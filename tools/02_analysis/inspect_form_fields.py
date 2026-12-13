import pathlib
import urllib.parse

FILES = [
    "analysis/capture/uniques/body_2278_video.txt",
    "analysis/capture/uniques/body_3605_video+story.txt",
    "analysis/capture/forward_story/body_1579.txt",
    "analysis/capture/effect_path/body_106.txt",
]
KEYS = [
    "creation_source_from", "content_source", "is_share_post", "is_story",
    "shoot_way", "shoot_enter_from", "shoot_enter_method", "share_from",
    "story_source_type", "aweme_type", "download_type", "item_duet",
    "item_share", "user_story_ttl", "user_story_interactive", "is_new_share",
    "music_selected_from", "initial_privacy_status", "user_declare_info",
    "aigc_metadata", "is_private", "is_upload_audio_track",
]

for name in FILES:
    s = pathlib.Path(name).read_text(encoding="utf-8", errors="ignore")
    if "'asc': '" in s:
        s = s.split("'asc': '", 1)[1]
    q = urllib.parse.parse_qs(s, keep_blank_values=True)
    print(f"\n### {name} ({len(q)} keys)")
    for key in KEYS:
        if key in q:
            print(f"{key}={q[key][0][:300]}")

def load(name):
    s = pathlib.Path(name).read_text(encoding="utf-8", errors="ignore")
    if "'asc': '" in s:
        s = s.split("'asc': '", 1)[1]
    return {k: v[0] for k, v in urllib.parse.parse_qs(s, keep_blank_values=True).items()}

normal = load(FILES[0])
story = load(FILES[1])
print("\n### LOCAL VIDEO -> LOCAL STORY differences")
for key in sorted(set(normal) | set(story)):
    a, b = normal.get(key), story.get(key)
    if a != b:
        print(f"{key}: normal={str(a)[:180]} | story={str(b)[:180]}")
