type Request = {
  method?: string;
  query: Record<string, string | string[] | undefined>;
};

type Response = {
  status(code: number): Response;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
};

type NominatimResult = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    county?: string;
    state?: string;
    country?: string;
  };
};

export default async function handler(req: Request, res: Response) {
  res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    res.status(405).json({ error: "GET 요청만 지원합니다." });
    return;
  }

  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2 || query.length > 120) {
    res.status(400).json({ error: "장소를 두 글자 이상 입력해 주세요." });
    return;
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    addressdetails: "1",
    limit: "5",
    "accept-language": "ko,en",
  }).toString();

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "EodikkajiDistance/1.0 (Vercel web application)",
        "Accept-Language": "ko,en",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      res.status(502).json({ error: "장소 검색 서비스에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요." });
      return;
    }

    const places = (await response.json()) as NominatimResult[];
    res.status(200).json(
      places.map((place) => ({
        id: place.place_id,
        name: place.display_name,
        latitude: Number(place.lat),
        longitude: Number(place.lon),
        category: place.type,
        address: place.address,
      })),
    );
  } catch {
    res.status(502).json({ error: "장소 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." });
  }
}
