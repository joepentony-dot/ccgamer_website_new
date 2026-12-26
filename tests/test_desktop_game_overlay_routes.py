"""Offline tests for strict artwork-to-emulator link identity."""
import hashlib
import json
import importlib.util
import pathlib
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("builder", pathlib.Path(__file__).resolve().parents[1] / "scripts/build-desktop-game-overlays.py")
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

class RouteIdentityTests(unittest.TestCase):
    def test_canonical_target(self):
        self.assertEqual(builder.parse_target("/emulator/c64/?game=blast-0003&amp;autoplay=1"), "blast-0003")

    def test_reject_ambiguous_or_external_targets(self):
        base = "/emulator/c64/?game=blast-0003&autoplay=1"
        for target in [base + "&game=blast-0004", base + "&autoplay=1", base + "&unknown=1", base + "#fragment",
                       "https://example.com" + base, "//example.com" + base, base.replace("blast-0003", "../unsafe"),
                       base.replace("autoplay=1", "autoplay=0"), base + "&", None]:
            with self.subTest(target=target):
                self.assertIsNone(builder.parse_target(target))

    def test_duplicate_or_invalid_manifest_slugs_fail_closed(self):
        for rows in [[{"slug": "1942"}, {"slug": "1942"}], [{"slug": "../bad"}], [None]]:
            with self.assertRaises(ValueError):
                builder.index_routes({"routes": rows})

    def test_video_manifest_and_html_must_agree(self):
        row = {"status":"play", "videoId":"video-1", "fallback":"/games/1942/",
               "target":"/emulator/c64/?game=blast-0003&amp;autoplay=1"}
        self.assertEqual(builder.verified_route_id(row,"1942","video-1","blast-0003"),"blast-0003")
        self.assertIsNone(builder.verified_route_id(row,"1942","other","blast-0003"))
        self.assertIsNone(builder.verified_route_id(row,"1942","video-1","blast-0004"))
        self.assertIsNone(builder.verified_route_id(dict(row,status="fallback"),"1942","video-1","blast-0003"))
        self.assertIsNone(builder.verified_route_id(dict(row,fallback="/games/other/"),"1942","video-1","blast-0003"))

    def test_duplicate_or_invalid_marked_html_links_fail_closed(self):
        with tempfile.TemporaryDirectory() as tmp:
            page = pathlib.Path(tmp) / "index.html"
            valid = '<a data-ccg-play-in-emulator="true" href="/emulator/c64/?game=blast-0003&amp;autoplay=1">Play</a>'
            invalid = '<a data-ccg-play-in-emulator="true" href="/bad">Play</a>'
            page.write_text(valid, encoding="utf-8")
            self.assertEqual(builder.game_id(page), "blast-0003")
            for html in [valid+valid,valid+invalid,invalid]:
                page.write_text(html, encoding="utf-8")
                self.assertIsNone(builder.game_id(page))

class MediaIdentityTests(unittest.TestCase):
    def fixture(self, root, *, conflict=False, stale=False):
        a, b = "a"*64, "b"*64
        def write(rel, obj):
            path = root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(obj), encoding="utf-8")
            return path
        write("emulator/c64/library.json", {"version":1,"entries":[
            {"id":"owner-crt-more-demo","format":"crt","approved":True,"sha256":b if conflict else a},
            {"id":"unapproved","format":"prg","approved":False,"sha256":a}]})
        write("emulator/c64/media/blast/catalog.json", {"version":2,"recordCount":1,"games":[["blast-0001","Demo","prg",0,0,5,a]]})
        archive=write("emulator/c64/media/prg-archive/catalog.json", {"version":2,"recordCount":1,"packs":[{}],"games":[["archive-00001","Demo","prg",0,0,5,b]]})
        write("emulator/c64/media/prg-archive/ready.json", {"version":1,"recordCount":1,"packCount":1,
            "catalogSHA256":a if stale else hashlib.sha256(archive.read_bytes()).hexdigest()})
        write("emulator/c64/media/cartridge-replacements/active.json", {"version":1,"recordCount":1,
            "ownerRedistributionAttested":True,"originalFormatsPreserved":True,"games":[["Demo","demo.crt",65728,a,19]]})

    def test_matching_media_identity_is_bound_across_catalogues(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            self.fixture(root)
            media=builder.index_media(root)
            self.assertEqual(media["owner-crt-more-demo"],("a"*64,"crt"))
            self.assertEqual(media["blast-0001"],("a"*64,"prg"))
            self.assertEqual(media["archive-00001"],("b"*64,"prg"))
            self.assertNotIn("unapproved",media)

    def test_conflicting_identity_is_excluded(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            self.fixture(root,conflict=True)
            self.assertNotIn("owner-crt-more-demo",builder.index_media(root))

    def test_stale_archive_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)
            self.fixture(root,stale=True)
            with self.assertRaisesRegex(ValueError,"readiness mismatch"):
                builder.index_media(root)

class VisualSourceTests(unittest.TestCase):
    def test_preview_requires_exact_local_catalogue_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp).resolve()
            path=root/"resources/images/thumbnails/all/demo.png"
            path.parent.mkdir(parents=True)
            path.write_bytes(b"fixture")
            self.assertEqual(builder.thumbnail_source(root,"resources/images/thumbnails/all/demo.png"),path)
            for raw in ["../demo.png","resources/images/thumbnails/all/../demo.png","https://example.com/demo.png","resources/images/thumbnails/all/missing.png"]:
                self.assertIsNone(builder.thumbnail_source(root,raw))

    def test_preview_fallback_is_explicit_and_pinned(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp).resolve()
            raw="resources/images/thumbnails/all/android_nim_new.png"
            path=root/raw
            path.parent.mkdir(parents=True)
            path.write_bytes(b"reviewed preview")
            pin=(("Android Nim","C64",1985,"64 Tape Computing"),raw,builder.digest(path))
            game={"slug":"android-nim","title":"Android Nim","system":"C64","year":1985,
                  "credits":{"publisher":["64 Tape Computing"]},"thumbnail":raw}
            with patch.dict(builder.PREVIEW_FALLBACKS,{"android-nim":pin}):
                self.assertEqual(builder.resolve_preview_fallback(root,game),(path,"ccg-preview-fallback"))
                self.assertIsNone(builder.resolve_preview_fallback(root,dict(game,system="PET")))
                self.assertIsNone(builder.resolve_preview_fallback(root,dict(game,thumbnail="wrong.png")))
                path.write_bytes(b"changed")
                self.assertIsNone(builder.resolve_preview_fallback(root,game))

    def test_compilation_candidate_only_requires_exact_complete_pair_and_media(self):
        entry=builder.COMPILATION_ENTRY
        media={entry:(builder.COMPILATION_SHA,"crt")}
        linked={entry:list(builder.COMPILATION_TITLES)}
        for slug,pin in builder.COMPILATION_TITLES.items():
            game={"slug":slug,"title":pin[0],"system":pin[1],"year":pin[2],"credits":{"publisher":[pin[3]]}}
            self.assertEqual(builder.resolve_compilation_slot(game,entry,linked,media),pin[4])
            self.assertIsNone(builder.resolve_compilation_slot(game,entry,{entry:[slug]},media))
            self.assertIsNone(builder.resolve_compilation_slot(game,entry,{entry:[*linked[entry],"other"]},media))
            self.assertIsNone(builder.resolve_compilation_slot(game,entry,linked,{entry:("a"*64,"crt")}))
            self.assertIsNone(builder.resolve_compilation_slot(dict(game,title="wrong"),entry,linked,media))
            self.assertIsNone(builder.resolve_compilation_slot(game,"another",linked,media))

    def test_text_that_cannot_fit_is_rejected(self):
        from PIL import Image, ImageDraw
        font=pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
        if not font.exists():
            self.skipTest("native pilot font unavailable")
        draw=ImageDraw.Draw(Image.new("RGB",(100,100)))
        with self.assertRaisesRegex(ValueError,"safe panel"):
            builder.bounded_text(draw,"W"*100,(0,0,10,10),24,font,"white")

    def test_long_actual_credits_wrap_within_the_panel(self):
        from PIL import Image, ImageDraw
        font=pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
        if not font.exists():
            self.skipTest("native pilot font unavailable")
        for text in ("Chris Hülsbeck / Ramiro Vaca / Stefan Hartwig",
                     "CBS Electronics Software / Epyx / US Gold",
                     "Ben Daglish / Dave Pridmore / Greg A. Holmes"):
            image=Image.new("RGB",(300,70),"black")
            builder.bounded_text(ImageDraw.Draw(image),text,(10,10,290,57),27,font,"white",wrap=True)
            x0,y0,x1,y1=image.getbbox()
            self.assertTrue(10<=x0<x1<=290 and 10<=y0<y1<=57, (text,image.getbbox()))
        with self.assertRaisesRegex(ValueError,"safe panel"):
            builder.bounded_text(ImageDraw.Draw(image),"W"*100,(10,10,290,57),27,font,"white",wrap=True)

    def test_pinned_alias_requires_exact_identity_unique_asset_and_bytes(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            boxes=pathlib.Path(tmp).resolve()
            path=boxes/"m-u-l-e.webp"
            path.write_bytes(b"fixture")
            row={"slug":"mule","title":"M.U.L.E.","system":"C64","year":1983}
            pin=("M.U.L.E.","C64",1983,path.name,hashlib.sha256(b"fixture").hexdigest())
            with patch.dict(builder.REVIEWED_BOX_ALIASES, {"mule":pin}):
                index={path.name.casefold():[path]}
                self.assertEqual(builder.resolve_box_art(row,boxes,index),(path,"reviewed-alias"))
                for change in [{"title":"Another game"},{"year":1984},{"system":"Amiga"},{"slug":"mule-2"}]:
                    self.assertIsNone(builder.resolve_box_art(dict(row,**change),boxes,index))
                self.assertIsNone(builder.resolve_box_art(row,boxes,{}))
                self.assertIsNone(builder.resolve_box_art(row,boxes,{path.name:[path,path]}))
                exact=boxes/"mule.webp"
                exact.write_bytes(b"another candidate")
                self.assertIsNone(builder.resolve_box_art(row,boxes,{**index,"mule.webp":[exact]}))
                path.write_bytes(b"changed bytes")
                self.assertIsNone(builder.resolve_box_art(row,boxes,index))

    def test_exact_asset_unique_regular_and_unmatched_names_stay_unresolved(self):
        with tempfile.TemporaryDirectory() as tmp:
            boxes=pathlib.Path(tmp).resolve()
            path=boxes/"demo.webp"
            path.write_bytes(b"fixture")
            row={"slug":"demo","title":"Demo","system":"C64","year":1986}
            self.assertEqual(builder.resolve_box_art(row,boxes,{"demo.webp":[path]}),(path,"exact-slug"))
            self.assertIsNone(builder.resolve_box_art(row,boxes,{"demo.webp":[path,path]}))
            self.assertIsNone(builder.resolve_box_art(dict(row,slug="de-mo"),boxes,{"demo.webp":[path]}))
            link=boxes/"other.webp"
            link.symlink_to(path)
            self.assertIsNone(builder.resolve_box_art(dict(row,slug="other"),boxes,{"other.webp":[link]}))

class CatalogueCoverageTests(unittest.TestCase):
    def fixture(self, root):
        from PIL import Image
        MediaIdentityTests().fixture(root)
        boxes=root/"resources/images/games/boxes-3d"
        boxes.mkdir(parents=True)
        rows=[]
        routes=[]
        for slug, entry in [
            ("ready","archive-00001"),("crossfire","blast-0001"),
            ("conflicting","blast-0001"),("missing-art","owner-crt-more-demo"),
            ("pending",None),("missing-link",None),("unavailable","not-present")]:
            rows.append({"slug":slug,"title":slug,"year":1986,"system":"C64","videoid":slug})
            if entry:
                target="/emulator/c64/?game="+entry+"&autoplay=1"
                routes.append({"slug":slug,"videoId":slug,"status":"play","target":target,
                               "fallback":"/games/"+slug+"/"})
                page=root/"games"/slug/"index.html"
                page.parent.mkdir(parents=True)
                page.write_text('<a data-ccg-play-in-emulator="true" href="'+target+'">Play</a>')
            if slug!="missing-art":
                Image.new("RGB",(110,110),"red").save(boxes/(slug+".webp"),"WEBP")
        (root/"games/games.json").write_text(json.dumps(rows))
        (root/"play-links.json").write_text(json.dumps({"routes":routes}))
        pending=root/"data/c64-emulator-links-pending.json"
        pending.parent.mkdir()
        pending.write_text(json.dumps({"entries":[{"slug":"pending"}]}))

    def report(self, root, only=None, audit=True):
        out=root.parent/("audit" if audit else "render")
        out.mkdir()
        font=pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
        builder.build(root,out,font,only or set(),audit_only=audit)
        result=json.loads((out/"candidate-report.json").read_text())
        self.assertEqual(result["auditOnly"],audit)
        self.assertFalse(result["productionApproved"])
        return out,{row["slug"]:row for row in result["entries"]}

    def test_catalogue_audit_includes_every_non_arena_and_no_render(self):
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)/"repository"
            self.fixture(root)
            with patch.object(builder,"render",side_effect=AssertionError("audit must not render")):
                out, rows=self.report(root)
            self.assertEqual({slug:row["status"] for slug,row in rows.items()},{
                "ready":"candidate-ready","conflicting":"shared-emulator-id",
                "missing-art":"artwork-match-unresolved","pending":"emulator-match-pending",
                "missing-link":"verified-link-missing-or-inconsistent","unavailable":"media-identity-unresolved"})
            self.assertFalse((out/"images").exists())
            self.assertEqual(rows["ready"]["mediaSHA256"],"b"*64)
            self.assertEqual(rows["missing-art"]["entryId"],"owner-crt-more-demo")

    def test_single_title_cannot_bypass_arena_duplicate(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)/"repository"
            self.fixture(root)
            _,rows=self.report(root,{"conflicting"})
            self.assertEqual(set(rows),{"conflicting"})
            self.assertEqual(rows["conflicting"]["status"],"shared-emulator-id")

    def test_audit_and_render_bind_same_media_and_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)/"repository"
            self.fixture(root)
            font=pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
            if not font.is_file():
                self.skipTest("native pilot font unavailable")
            _,audit=self.report(root,{"ready"})
            output,render=self.report(root,{"ready"},False)
            row=render["ready"]
            self.assertEqual(row["status"],"candidate-not-approved")
            for key in ("entryId","source","sourceSHA256","mediaSHA256","mediaFormat","artworkMatch"):
                self.assertEqual(row[key],audit["ready"][key])
            self.assertEqual(builder.digest(output/row["candidate"]),row["candidateSHA256"])

class LaunchBoxIntakeTests(unittest.TestCase):
    def test_candidate_ingestion_binds_source_bytes_and_never_overwrites_catalogue(self):
        from io import BytesIO
        from PIL import Image
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)/"repository"
            CatalogueCoverageTests().fixture(root)
            games_path=root/"games/games.json"
            games=json.loads(games_path.read_text())
            next(g for g in games if g["slug"]=="ready")["credits"]={"publisher":["Fixture Publisher"]}
            games_path.write_text(json.dumps(games))
            (root/"resources/images/games/boxes-3d/ready.webp").unlink()
            source=pathlib.Path(tmp)/"intake"
            source.mkdir()
            spec={"identity":("ready","C64",1986,"Fixture Publisher"),
                  "record":"https://gamesdb.launchbox-app.com/games/images/123-fixture",
                  "cover":("https://images.launchbox-app.com/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg","JPEG",(110,110)),
                  "logo":("https://images.launchbox-app.com/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.png","PNG",(160,110))}
            def fake(url):
                role="cover" if url.endswith(".jpg") else "logo"
                _,fmt,size=spec[role]
                raw=BytesIO()
                Image.new("RGB",size,"blue").save(raw,fmt)
                return raw.getvalue()
            with patch.dict(builder.LAUNCHBOX_PILOTS,{"ready":spec},clear=True):
                manifest=builder.stage_launchbox(root,source,fake)
                self.assertFalse(manifest["productionApproved"])
                intake=builder.load_launchbox_intake(source)
                self.assertEqual(set(intake),{"ready"})
                out=pathlib.Path(tmp)/"out"
                out.mkdir()
                font=pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
                self.assertTrue(font.is_file())
                builder.build(root,out,font,{"ready"},launchbox_intake=source)
                row=json.loads((out/"candidate-report.json").read_text())["entries"][0]
                self.assertEqual(row["status"],"candidate-not-approved")
                self.assertEqual(row["sourceOrigin"],"launchbox")
                self.assertEqual(row["logoSHA256"],manifest["entries"][0]["logo"]["sha256"])
                self.assertFalse((root/"resources/images/games/boxes-3d/ready.webp").exists())
                # New, valid image bytes with different contents still fail the intake pin.
                Image.new("RGB",(160,110),"red").save(source/"ready/logo.png","PNG")
                with self.assertRaisesRegex(ValueError,"staged source mismatch"):
                    builder.load_launchbox_intake(source)

    def test_partial_source_failure_keeps_other_exact_titles(self):
        from unittest.mock import patch
        from PIL import Image
        from io import BytesIO
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp).resolve()
            games=root/"games"
            games.mkdir()
            names=("one","two")
            (games/"games.json").write_text(json.dumps([
                {"slug":n,"title":n,"system":"C64","year":1986,"credits":{"publisher":["Fixture"]}} for n in names]))
            specs={}
            for n in names:
                specs[n]={"identity":(n,"C64",1986,"Fixture"),
                          "record":"https://gamesdb.launchbox-app.com/games/images/123-"+n,
                          "cover":("https://images.launchbox-app.com/"+n+".jpg","JPEG",(110,110)),
                          "logo":("https://images.launchbox-app.com/"+n+".png","PNG",(110,110))}
            def fake(url):
                if url.endswith("two.png"):
                    raise OSError("unavailable")
                buff=BytesIO()
                Image.new("RGB",(110,110),"blue").save(buff,"JPEG" if url.endswith(".jpg") else "PNG")
                return buff.getvalue()
            out=root/"intake"
            out.mkdir()
            with patch.dict(builder.LAUNCHBOX_PILOTS,specs,clear=True):
                result=builder.stage_launchbox(root,out,fake)
                self.assertEqual([row["slug"] for row in result["failed"]],["two"])
                self.assertEqual(set(builder.load_launchbox_intake(out)),{"one"})
                self.assertFalse((out/"two").exists())
                result["failed"]=[]
                (out/"launchbox-intake.json").write_text(json.dumps(result))
                with self.assertRaisesRegex(ValueError,"coverage"):
                    builder.load_launchbox_intake(out)

    def test_pinned_replacement_and_cover_only_fanart(self):
        from io import BytesIO
        from PIL import Image
        from unittest.mock import patch
        with tempfile.TemporaryDirectory() as tmp:
            root=pathlib.Path(tmp)/"repository"
            CatalogueCoverageTests().fixture(root)
            game_path=root/"games/games.json"
            games=json.loads(game_path.read_text())
            next(g for g in games if g["slug"]=="ready")["credits"]={"publisher":["Fixture Publisher"]}
            game_path.write_text(json.dumps(games))
            original=root/"resources/images/games/boxes-3d/ready.webp"
            old=original.read_bytes()
            spec={"identity":("ready","C64",1986,"Fixture Publisher"),
                  "record":"https://gamesdb.launchbox-app.com/games/images/123-fixture",
                  "cover":("https://images.launchbox-app.com/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa.jpg","JPEG",(110,110)),
                  "replaceCatalogueSHA256":builder.digest(original),
                  "artworkEdition":"Fanart - Box - Front (not original packaging)","coverLabel":"FAN ART COVER"}
            src=pathlib.Path(tmp)/"intake";src.mkdir()
            buff=BytesIO();Image.new("RGB",(110,110),"blue").save(buff,"JPEG")
            with patch.dict(builder.LAUNCHBOX_PILOTS,{"ready":spec},clear=True):
                intake=builder.stage_launchbox(root,src,lambda url:buff.getvalue())
                self.assertEqual(set(intake["entries"][0]),{"slug","record","cover"})
                out=pathlib.Path(tmp)/"out";out.mkdir()
                font=pathlib.Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
                builder.build(root,out,font,{"ready"},launchbox_intake=src)
                row=json.loads((out/"candidate-report.json").read_text())["entries"][0]
                self.assertEqual(row["status"],"candidate-not-approved")
                self.assertFalse(row["originalReleaseArtwork"])
                self.assertEqual(row["replacedCatalogueSHA256"],builder.digest(original))
                self.assertNotIn("logoSource",row)
                self.assertEqual(original.read_bytes(),old)
                spec.pop("replaceCatalogueSHA256")
                blocked=pathlib.Path(tmp)/"blocked";blocked.mkdir()
                with self.assertRaisesRegex(ValueError,"source collision"):
                    builder.build(root,blocked,font,{"ready"},launchbox_intake=src)
                spec["replaceCatalogueSHA256"]="0"*64
                with self.assertRaisesRegex(ValueError,"replacement source changed"):
                    builder.build(root,blocked,font,{"ready"},launchbox_intake=src)
                intake["entries"][0]["logo"]={}
                (src/"launchbox-intake.json").write_text(json.dumps(intake))
                with self.assertRaisesRegex(ValueError,"source roles"):
                    builder.load_launchbox_intake(src)

    def test_source_identity_rejects_wrong_platform_release_or_publisher(self):
        spec=builder.LAUNCHBOX_PILOTS["knightmare"]
        game={"title":"Knightmare","system":"C64","year":1987,"credits":{"publisher":["Activision"]}}
        self.assertTrue(builder.validate_launchbox_identity(game,spec))
        for alternate in [dict(game,year=1984),dict(game,system="Amiga"),dict(game,credits={"publisher":["Romik Software"]})]:
            self.assertFalse(builder.validate_launchbox_identity(alternate,spec))
        with self.assertRaisesRegex(ValueError,"unexpected LaunchBox source"):
            builder.fetch_launchbox_image("https://example.com/unsafe.jpg")

if __name__ == "__main__":
    unittest.main()
