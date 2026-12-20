"""Numeric private diagnostics for the pinned Boxedwine AudioWorklet.

The processor counts rendered and starved frames in the *output* quantum;
the producer queue counts input-rate frames. Do not confuse these units.
No audio is recorded, and a numerical pass is not an audible acceptance.
"""
def summarise(snapshot):
    if not isinstance(snapshot, dict) or snapshot.get("backend") != "audio-worklet":
        raise ValueError("Expected the actual AudioWorklet backend")
    if snapshot.get("failed") or snapshot.get("state") != "running":
        raise ValueError("AudioWorklet is not running")
    output_rate = snapshot.get("sampleRate")
    if type(output_rate) not in (int, float) or not 8000 <= output_rate <= 192000:
        raise ValueError("Invalid hardware output sample rate")
    devices, identities = [], set()
    rows = snapshot.get("devices")
    if not isinstance(rows, list):
        raise ValueError("Invalid audio device list")
    for device in rows:
        if not isinstance(device, dict):
            raise ValueError("Invalid audio device")
        identity = device.get("id")
        if type(identity) not in (int, str) or identity == "" or identity in identities:
            raise ValueError("Missing or duplicate audio device id")
        identities.add(identity)
        for key in ("renderedFrames", "starvedFrames", "starvationEpisodes", "nonzeroSamples", "queueFailures"):
            value = device.get(key)
            if type(value) is not int or value < 0:
                raise ValueError("Invalid device counter: " + key)
        if device["starvedFrames"] > device["renderedFrames"]:
            raise ValueError("Starved output frames exceed rendered output frames")
        devices.append(dict(device, renderedSeconds=round(device["renderedFrames"]/output_rate, 3),
                            starvedOutputMs=round(device["starvedFrames"]*1000/output_rate, 3)))
    if not devices:
        raise ValueError("No actual audio device")
    return {"outputRate": output_rate, "devices": devices}


def compare_samples(previous, current):
    """Report output underruns between observations; any reset is explicit."""
    first = summarise(previous)
    second = summarise(current)
    a, b = {d["id"]: d for d in first["devices"]}, {d["id"]: d for d in second["devices"]}
    if first["outputRate"] != second["outputRate"] or a.keys() != b.keys():
        return {"deviceReset": True, "reason": "output rate or device identity changed"}
    if any(a[i].get("inputRate") != b[i].get("inputRate") for i in a):
        return {"deviceReset": True, "reason": "input rate changed"}
    keys = ("renderedFrames", "starvedFrames", "starvationEpisodes", "nonzeroSamples", "queueFailures")
    deltas = {i: {k: b[i][k]-a[i][k] for k in keys} for i in a}
    if any(v < 0 for row in deltas.values() for v in row.values()):
        return {"deviceReset": True, "reason": "counter decreased"}
    if any(row["starvedFrames"] > row["renderedFrames"] for row in deltas.values()):
        return {"deviceReset": True, "reason": "inconsistent output-frame delta"}
    for row in deltas.values():
        # A running context with no output advancement is not a clean interval.
        row["outputAdvanced"] = row["renderedFrames"] > 0
        row["renderedSeconds"] = round(row["renderedFrames"]/second["outputRate"], 3)
        row["starvedOutputMs"] = round(row["starvedFrames"]*1000/second["outputRate"], 3)
    return {"deviceReset": False, "devices": deltas,
            "allDevicesAdvanced": all(row["outputAdvanced"] for row in deltas.values()),
            # Sum over devices, not elapsed interruption wall time if devices overlap.
            "starvedOutputMs": round(sum(d["starvedFrames"] for d in deltas.values())*1000/second["outputRate"], 3)}


def report_interval(previous, current):
    """A missing or stopped sample never looks like a zero-starvation interval."""
    try:
        return {"available": True, **compare_samples(previous, current)}
    except ValueError as exc:
        return {"available": False, "reason": str(exc)}
