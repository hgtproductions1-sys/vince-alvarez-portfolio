import { SciFiMedia } from './SciFiMedia';

export function CapabilityMedia({ file, alt }: { file: string; alt: string }) {
  return <SciFiMedia
    src={`/images/capabilities/${file}.webm`}
    poster={`/images/capabilities/${file}.webp`}
    gifFallback={`/images/capabilities/${file}.gif`}
    alt={alt}
    width={1080}
    height={540}
    className="capability-gif"
  />;
}
