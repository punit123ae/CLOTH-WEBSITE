"""Generate a saved model crop locally with separately installed FASHN VTON v1.5."""
import argparse
from pathlib import Path

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--couple', type=Path, required=True)
    p.add_argument('--garment', type=Path, required=True)
    p.add_argument('--side', choices=['left','right'], required=True)
    p.add_argument('--category', choices=['tops','one-pieces'], required=True)
    p.add_argument('--garment-photo-type', choices=['flat-lay','model'], default='flat-lay')
    p.add_argument('--weights', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args()
    from PIL import Image, ImageOps
    from fashn_vton import TryOnPipeline
    base = ImageOps.exif_transpose(Image.open(args.couple)).convert('RGB')
    w,h = base.size
    left = int(w*.42+.5) if args.side == 'right' else 0
    right = w if args.side == 'right' else int(w*.58+.5)
    person = base.crop((left,0,right,h))
    raw = ImageOps.exif_transpose(Image.open(args.garment)).convert('RGBA')
    garment = Image.new('RGB', raw.size, 'white')
    garment.paste(raw, mask=raw.getchannel('A'))
    pipe = TryOnPipeline(weights_dir=str(args.weights))
    result = pipe(person_image=person,garment_image=garment,category=args.category,garment_photo_type=args.garment_photo_type)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    result.images[0].save(args.output)
    print('Saved preview. Inspect garment and model alignment before uploading.')

if __name__ == '__main__':
    main()
