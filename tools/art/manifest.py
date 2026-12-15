"""Write client/src/scenes/art-manifest.json listing the layer files of every scene."""
import json, os, sys

def write(art_dir, out_json):
    data = {}
    for scene in sorted(os.listdir(art_dir)):
        p = os.path.join(art_dir, scene)
        if not os.path.isdir(p):
            continue
        modes = {}
        for f in sorted(os.listdir(p)):
            if f.endswith('.webp') and '-' in f:
                mode, layer = f[:-5].split('-', 1)
                modes.setdefault(mode, []).append(layer)
        if os.path.exists(os.path.join(p, 'motion.webp')):
            modes['motion'] = 1
        data[scene] = modes
    with open(out_json, 'w') as fh:
        json.dump(data, fh, indent=1, sort_keys=True)

if __name__ == '__main__':
    write(sys.argv[1], sys.argv[2])
