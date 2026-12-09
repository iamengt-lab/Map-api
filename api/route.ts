type Request = {
  method?: string;
  query: Record<string, string | string[] | undefined>;
};

type Response = {
  status(code: number): Response;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
};

type OsrmResponse = {
  code: string;
  routes?: Array<{ distance: number; duration: number }>;
};

function coordinate(value: string | string[] | undefined) {
  if (typeof value !== "string" || value.trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export default async function handler(req: Request, res: Response) {
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=3600");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ error: "GET 요청만 지원합니다." });
    return;
  }

  const fromLat = coordinate(req.query.fromLat);
  const fromLon = coordinate(req.query.fromLon);
  const toLat = coordinate(req.query.toLat);
  const toLon = coordinate(req.query.toLon);
  const coordinates = [fromLat, fromLon, toLat, toLon];

  if (
    coordinates.some((value) => value === null) ||
    fromLat! < -90 ||
    fromLat! > 90 ||
    toLat! < -90 ||
    toLat! > 90 ||
    fromLon! < -180 ||
    fromLon! > 180 ||
    toLon! < -180 ||
    toLon! > 180
  ) {
    res.status(400).json({ error: "올바른 출발지와 도착지 좌표가 필요합니다." });
    return;
  }

  const url = `https://router.project-osrm.org/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=false&steps=false`;

  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      res.status(502).json({ error: "경로 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." });
      return;
    }

    const result = (await response.json()) as OsrmResponse;
    const route = result.routes?.[0];
    if (result.code !== "Ok" || !route) {
      res.status(404).json({ error: "두 장소 사이의 자동차 경로를 찾을 수 없습니다." });
      return;
    }

    res.status(200).json({ distanceMeters: route.distance, durationSeconds: route.duration });
  } catch {
    res.status(502).json({ error: "경로 계산 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
  }
}
