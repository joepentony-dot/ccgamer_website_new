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
    if not isinstance(output_rate, (int, float)) or not 8000 <= output_rate <= 192000:
        raise ValueError("Invalid hardware output sample rate")
    devices = []
    for device in snapshot.get("devices", []):
        for key in ("renderedFrames", "starvedFrames", "starvationEpisodes", "nonzeroSamples", "queueFailures"):
            value = device.get(key)
            if not isinstance(value, int) or value < 0:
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
        return {"deviceReset": True}
    keys = ("renderedFrames", "starvedFrames", "starvationEpisodes", "nonzeroSamples", "queueFailures")
    deltas = {i: {k: b[i][k]-a[i][k] for k in keys} for i in a}
    if any(v < 0 for row in deltas.values() for v in row.values()):
        return {"deviceReset": True}
    return {"deviceReset": False, "devices": deltas,
            "starvedOutputMs": round(sum(d["starvedFrames"] for d in deltas.values())*1000/second["outputRate"], 3)}
