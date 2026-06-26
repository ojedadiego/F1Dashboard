import { useQuery } from "@tanstack/react-query";

const JOLPICA_BASE = "https://api.jolpi.ca/ergast/f1";

export interface JolpicaSession {
  sessionKey: string;
  label: string;
  date: string;
  circuit: string;
  sessionName: string;
  year: number;
}

interface JolpicaRace {
  season: string;
  round: string;
  raceName: string;
  Circuit: { circuitName: string };
  date: string;
  time?: string;
  Qualifying?: { date: string };
  Sprint?: { date: string };
  FirstPractice?: { date: string };
  SecondPractice?: { date: string };
  ThirdPractice?: { date: string };
}

async function fetchCurrentSeasonRaces(): Promise<JolpicaSession[]> {
  const year = new Date().getFullYear();
  const res = await fetch(`${JOLPICA_BASE}/${year}.json`);
  if (!res.ok) throw new Error(`Jolpica error: ${res.status}`);
  const json = await res.json() as {
    MRData: { RaceTable: { Races: JolpicaRace[] } }
  };
  const races = json.MRData.RaceTable.Races;

  const sessions: JolpicaSession[] = [];
  for (const race of races) {
    const circuit = race.Circuit.circuitName;
    const base = { circuit, year };

    // Race session (use round number as session key placeholder — real key comes from proxy)
    sessions.push({
      ...base,
      sessionKey: `race-${race.round}`,
      label: `${race.raceName} — Race`,
      sessionName: "Race",
      date: race.date,
    });

    if (race.Qualifying) {
      sessions.push({
        ...base,
        sessionKey: `quali-${race.round}`,
        label: `${race.raceName} — Qualifying`,
        sessionName: "Qualifying",
        date: race.Qualifying.date,
      });
    }

    if (race.Sprint) {
      sessions.push({
        ...base,
        sessionKey: `sprint-${race.round}`,
        label: `${race.raceName} — Sprint`,
        sessionName: "Sprint",
        date: race.Sprint.date,
      });
    }
  }

  return sessions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export function useJolpicaSessions() {
  return useQuery({
    queryKey: ["jolpica-sessions"],
    queryFn: fetchCurrentSeasonRaces,
    staleTime: 60 * 60 * 1000, // 1 hour — schedule doesn't change mid-session
    retry: 2,
  });
}
