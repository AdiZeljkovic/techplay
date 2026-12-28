"use client";
import { useEffect, useState } from "react";

const photo = (key: string, t: "ig" | "rl") => `https://raw.githubusercontent.com/rolux/gtadb.org/main/map/photos/6/${key},${t}.jpg`;

/* The map's best trick: the same corner in the game and in real Florida, one over the other */
export function Compare({ id, name }: { id: string; name: string }) {
  const [p, setP] = useState(50), [bad, setBad] = useState({ ig: false, rl: false });
  useEffect(() => { setP(50); setBad({ ig: false, rl: false }); }, [id]);
  if (bad.ig && bad.rl) return <div className="vc__cmp is-none"><span>No photo of this spot yet</span></div>;
  const one = bad.ig || bad.rl;
  return (
    <div className="vc__cmp" style={{ ["--p" as string]: `${one ? (bad.ig ? 0 : 100) : p}%` }}>
      {!bad.rl && <img className="vc__rl" src={photo(id, "rl")} alt={`${name} in real life`} onError={() => setBad((b) => ({ ...b, rl: true }))} />}
      {!bad.ig && <img className="vc__ig" src={photo(id, "ig")} alt={`${name} in the game`} onError={() => setBad((b) => ({ ...b, ig: true }))} />}
      {!bad.ig && <em className="is-l">In game</em>}
      {!bad.rl && <em className="is-r">Real life</em>}
      {!one && <><i aria-hidden="true" /><input type="range" min={0} max={100} value={p} aria-label="Slide between the game and real life" onChange={(e) => setP(Number(e.target.value))} /></>}
    </div>
  );
}
