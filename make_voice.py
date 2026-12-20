"""
Chandra Yatra VR - narration generator.

Run once on your PC (needs internet):
    pip install edge-tts
    python make_voice.py

Creates voice/*.mp3 and voice-map.js next to index.html.
Re-run it whenever you change any narrated line.
"""
import asyncio
import json
import pathlib
import re

import edge_tts

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / "voice"
OUT.mkdir(exist_ok=True)

HI_VOICE = "hi-IN-MadhurNeural"   # Hindi male neural voice (generic, not a voice clone)
EN_VOICE = "en-IN-PrabhatNeural"  # Indian English male neural voice
RATE = "-8%"

data = (ROOT / "data-bilingual.js").read_text(encoding="utf-8")
quote_hi = re.search(r'quoteHi:\s*"([^"]+)"', data).group(1)
quote_en = re.search(r'quoteEn:\s*"([^"]+)"', data).group(1)

# (Hindi, English) pairs - must match the speakBilingual(...) calls exactly.
PAIRS = [
    (quote_hi, quote_en),  # Scene 1 intro (from data-bilingual.js)
    ("प्रक्षेपण! चंद्रमा की ओर!", "Liftoff! Heading to the Moon!"),
    ("चंद्रमा पर सफल लैंडिंग!", "Touchdown confirmed! Welcome to the Moon."),
    ("चंद्रमा से प्रक्षेपण! हम पृथ्वी लौट रहे हैं!", "Liftoff from the Moon! Returning home to Earth."),
    ("पृथ्वी पर सुरक्षित वापसी! घर पर आपका स्वागत है।", "Safe landing on Earth! Welcome home."),
]


async def main():
    voice_map = {}
    for i, (hi, en) in enumerate(PAIRS):
        for text, voice, tag in ((hi, HI_VOICE, "hi"), (en, EN_VOICE, "en")):
            rel = f"voice/line{i}_{tag}.mp3"
            print("generating", rel)
            await edge_tts.Communicate(text, voice, rate=RATE).save(str(ROOT / rel))
            voice_map[text] = rel

    js = "window.CY_VOICE = " + json.dumps(voice_map, ensure_ascii=False, indent=2) + ";\n"
    (ROOT / "voice-map.js").write_text(js, encoding="utf-8")
    print("done: voice-map.js written with", len(voice_map), "entries")


asyncio.run(main())
