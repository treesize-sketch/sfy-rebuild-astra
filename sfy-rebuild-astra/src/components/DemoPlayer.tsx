"use client";

import { useState } from "react";
import { localDemo } from "@/lib/demoPlayback";

type Props = { path?: string; title: string; cue: string; bucket?: string };

export function DemoPlayer(props: Props) {
  return <Clip key={JSON.stringify([props.path, props.bucket])} {...props} />;
}

function Clip({ path, title, cue, bucket }: Props) {
  const source = localDemo(path, bucket);
  const [missing, setMissing] = useState(false);
  const [noTrack, setNoTrack] = useState(false);
  if (!source || missing) return <p role="status">Demo unavailable. {cue}</p>;
  return <figure style={{ margin: 0 }}>
    <video crossOrigin="anonymous" controls playsInline preload="metadata"
      aria-label={title} style={{ width: "100%", maxHeight: "65svh" }}
      src={source.video} onError={event => {
        if (event.target === event.currentTarget) setMissing(true);
      }}>
      <track kind="captions" srcLang="en" label="English" default
        src={source.track} onError={() => setNoTrack(true)} />
    </video>
    <figcaption>{noTrack && <span role="status">Captions unavailable. </span>}{cue}</figcaption>
  </figure>;
}
