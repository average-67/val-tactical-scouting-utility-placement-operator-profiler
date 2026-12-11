import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useOperator, useOperatorTiming } from "@/api/generated";
import type { OperatorOut, TimingWindow } from "@/api/generated";
import {
  BarList,
  Block,
  Grid2,
  KpiStrip,
  Note,
  OperatorImage,
  SideDot,
  useTop,
  Verdict,
} from "@/components/scout/dash";
import type { Line } from "@/components/scout/dash";
import { MapImage } from "@/components/scout/map-image";
import { MapView } from "@/components/scout/map-view";
import type { MapSide } from "@/components/scout/map-view";
import type { MapPoint } from "@/components/scout/map-view";
import { MapSelect } from "@/components/scout/pickers";
import { RateText } from "@/components/scout/rate";
import { PageHead, Status } from "@/components/scout/shell";
import { Kpi } from "@/components/scout/viz";
import { mapTitle } from "@/lib/format";
import { apart } from "@/lib/habits";
import { cells } from "@/lib/layer";
import { solid } from "@/lib/rate";

export const Route = createFileRoute("/operator")({ component: Operator });

const BUY = {
  pistol: "Pistol rounds",
  eco: "Eco",
  half: "Half buy",
  full: "Full buy",
} as const;
const STANCE = {
  forward: "Forward",
  held_back: "Held back",
  none: "No position",
} as const;

function Operator() {
  const { team, window, map } = Route.useSearch();
  const q = useOperator(team, { window });
  const o = q.data?.status === 200 ? q.data.data : undefined;
  return (
    <>
      <PageHead />
      <Status
        pending={q.isPending}
        status={q.data?.status}
        code={q.data && q.data.status !== 200 ? q.data.data.code : undefined}
      />
      {o && <Body o={o} team={team} window={window} map={map} />}
    </>
  );
}

function Body({
  o,
  team,
  window,
  map,
}: {
  o: OperatorOut;
  team: string;
  window?: string;
  map?: string;
}) {
  const lines: Line[] = [];
  if (
    o.main_holder &&
    (solid(o.hold.attacker) || solid(o.hold.defender)) &&
    o.hold.attacker.x + o.hold.defender.x > 0
  )
    lines.push({
      lead: `${o.main_holder} holds the Operator.`,
      rest: (
        <>
          On defence <RateText rate={o.hold.defender} />, on attack{" "}
          <RateText rate={o.hold.attacker} />.
        </>
      ),
    });
  const w = apart(o.won_with, o.won_without);
  if (w !== 0)
    lines.push({
      lead:
        w > 0
          ? "They win more with the Operator."
          : "They win less with the Operator.",
      rest: (
        <>
          With <RateText rate={o.won_with} />, without{" "}
          <RateText rate={o.won_without} />.
        </>
      ),
    });
  const d = apart(o.opening_duels, o.league_opening_duels);
  if (d !== 0)
    lines.push({
      lead:
        d > 0
          ? "Their Operator wins more opening duels than the league."
          : "Their Operator wins fewer opening duels than the league.",
      rest: (
        <>
          <RateText rate={o.opening_duels} /> against{" "}
          <RateText rate={o.league_opening_duels} />.
        </>
      ),
    });
  const byMap = [...o.by_map].sort((a, b) => b.hold.x - a.hold.x);
  const maps = useTop(byMap, 10);
  const buys = (Object.keys(BUY) as (keyof typeof BUY)[]).flatMap((b) =>
    o.by_buy[b] ? [{ key: b, label: BUY[b], rate: o.by_buy[b]! }] : [],
  );
  return (
    <>
      <Verdict
        question="Who holds the Operator, and does it pay off?"
        lines={lines}
        empty="No clear Operator pattern: little holding, or no clear gap in wins or opening duels."
        image={<OperatorImage width={320} />}
      />
      <KpiStrip>
        <Kpi label="Rounds with the Operator, defence" rate={o.hold.defender} />
        <Kpi label="Rounds with the Operator, attack" rate={o.hold.attacker} />
        <Kpi
          label="Rounds won with it"
          rate={o.won_with}
          league={o.won_without}
          against="rounds without"
        />
        <Kpi
          label="Opening duels won by the holder"
          rate={o.opening_duels}
          league={o.league_opening_duels}
        />
      </KpiStrip>
      <Grid2>
        <div className="space-y-6">
          <Block
            title="When do they hold it?"
            sub="Rounds where a player held an Operator at the end of the buy phase"
          >
            <BarList
              items={[
                {
                  key: "a",
                  label: "Attack",
                  icon: <SideDot side="attacker" />,
                  rate: o.hold.attacker,
                },
                {
                  key: "d",
                  label: "Defence",
                  icon: <SideDot side="defender" />,
                  rate: o.hold.defender,
                },
                ...buys,
              ]}
              refName="none"
            />
            <dl className="mt-5 grid grid-cols-[1fr_auto] gap-y-2 border-t border-border pt-3">
              <dt className="text-muted-foreground">Main holder</dt>
              <dd className="font-medium">{o.main_holder ?? "Nobody"}</dd>
              <dt className="text-muted-foreground">
                Maps where it changed hands
              </dt>
              <dd>
                <RateText rate={o.changes_hands} />
              </dd>
              <dt className="text-muted-foreground">
                Rounds with a mid-round pickup
              </dt>
              <dd>
                <RateText rate={o.pickups} />
              </dd>
            </dl>
          </Block>
          <Block
            title="Which maps do they hold it on?"
            sub="Rounds with an Operator held, most rounds first"
          >
            <BarList
              refName="none"
              items={maps.rows.map((m) => ({
                key: m.map,
                label: mapTitle(m.map),
                icon: <MapImage map={m.map} width={44} height={20} />,
                rate: m.hold,
              }))}
            />
            {maps.toggle}
          </Block>
        </div>
        <Timing team={team} window={window} map={map ?? byMap[0]?.map} />
      </Grid2>
    </>
  );
}

function Timing({
  team,
  window,
  map,
}: {
  team: string;
  window?: string;
  map?: string;
}) {
  const q = useOperatorTiming(
    team,
    { map: map ?? "", window },
    { query: { enabled: !!map } as never },
  );
  const t = q.data?.status === 200 ? q.data.data : undefined;
  const [side, setSide] = useState<MapSide>("both");
  const [hover, setHover] = useState<string>();
  const [pin, setPin] = useState<string>();
  const all = t ? cells(t.layer) : [];
  const total = all.reduce((n, c) => n + c.count, 0);
  const points: MapPoint[] = all.map((c) => ({
    id: `${c.u},${c.v},${c.side}`,
    u: c.u,
    v: c.v,
    weight: c.count,
    of: total,
    side: c.side,
    label: "Operator holder",
  }));
  return (
    <Block
      title="Where does the Operator stand?"
      sub="Holder positions in the first 100 s of the round; dots are cells with 8 or more positions, red attack, teal defence"
    >
      <div className="mb-4 flex">
        <MapSelect required fallback={map} />
      </div>
      {!map && <Note>Choose a map.</Note>}
      {q.data && q.data.status !== 200 && (
        <Note>No Operator positions on this map in this window.</Note>
      )}
      {t && map && (
        <>
          <MapView map={map} unit="positions" points={points} side={side} onSide={setSide} hover={hover} onHover={setHover} selected={pin} onSelect={setPin} />
          <table className="mt-4 w-full border-collapse">
            <thead>
              <tr className="border-b border-border text-left text-label text-muted-foreground">
                <th className="py-1.5 font-medium">After the buy phase</th>
                <th className="py-1.5 font-medium">Defence stance</th>
                <th className="py-1.5 text-right font-medium">
                  Holder forward
                </th>
              </tr>
            </thead>
            <tbody>
              {t.windows.map((w: TimingWindow) => (
                <tr key={w.start_s} className="h-8 border-b border-border">
                  <td>
                    {w.start_s}–{w.end_s} s
                  </td>
                  <td className={w.rate.thin ? "text-faint" : "font-medium"}>
                    {w.rate.thin ? "—" : STANCE[w.stance]}
                  </td>
                  <td className="text-right">
                    <RateText rate={w.rate} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-label text-faint">
            Forward: the holder stood past the nearest plant site toward the
            attackers in more than half of the rounds.
          </p>
        </>
      )}
    </Block>
  );
}
