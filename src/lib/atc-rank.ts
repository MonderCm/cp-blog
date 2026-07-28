export function getAtCRank(rating: number): string {
  if (rating >= 2800) return "红色段位";
  if (rating >= 2400) return "橙色段位";
  if (rating >= 2000) return "黄色段位";
  if (rating >= 1600) return "蓝色段位";
  if (rating >= 1200) return "水色段位";
  if (rating >= 800) return "绿色段位";
  if (rating >= 400) return "棕色段位";
  return "灰色段位";
}

export function formatAtCRank(rank: string): string {
  const legacy: Record<string, string> = {
    红: "红色段位",
    橙: "橙色段位",
    黄: "黄色段位",
    蓝: "蓝色段位",
    水: "水色段位",
    绿: "绿色段位",
    棕: "棕色段位",
    灰: "灰色段位",
  };
  return legacy[rank] ?? rank;
}
