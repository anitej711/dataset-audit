import { describe, expect, it } from "vitest";
import { href, parseHash, routeKey } from "../src/router";

describe("hash routes", () => {
  it.each([
    ["", { name: "home" }],
    ["#", { name: "home" }],
    ["#/", { name: "home" }],
    ["#/premier-league", { name: "league", league: "premier-league" }],
    ["#/premier-league/", { name: "league", league: "premier-league" }],
    ["#/premier-league/arsenal", { name: "club", league: "premier-league", club: "arsenal" }],
    ["#/ligue-1/paris-saint-germain?x=1", { name: "club", league: "ligue-1", club: "paris-saint-germain" }],
    ["#/premier-league/arsenal/ch3", { name: "club", league: "premier-league", club: "arsenal", chapter: "ch3" }],
    ["#/premier-league/arsenal/ch10", { name: "club", league: "premier-league", club: "arsenal", chapter: "ch10" }],
    ["#/premier-league/arsenal/e4", { name: "club", league: "premier-league", club: "arsenal", chapter: "e4" }],
    ["#/compare", { name: "compare" }],
    ["#/compare/premier-league/arsenal", { name: "compare", a: { league: "premier-league", club: "arsenal" } }],
    [
      "#/compare/premier-league/arsenal/vs/serie-a/inter",
      { name: "compare", a: { league: "premier-league", club: "arsenal" }, b: { league: "serie-a", club: "inter" } },
    ],
  ])("%s", (hash, want) => {
    expect(parseHash(hash)).toEqual(want);
  });

  it.each(["#/a/b/c", "#/a/b/ch11", "#/a/b/ch3/x", "#/compare/a", "#/compare/a/b/c", "#/compare/a/b/versus/c/d", "#/Premier-League", "#/../etc", "#/%E0%A4%A", "#/premier league"])("rejects %s", (hash) => {
    expect(parseHash(hash).name).toBe("not_found");
  });

  it("round-trips links", () => {
    expect(parseHash(href.club("serie-a", "inter"))).toEqual({ name: "club", league: "serie-a", club: "inter" });
    expect(parseHash(href.league("serie-a"))).toEqual({ name: "league", league: "serie-a" });
    expect(parseHash(href.home())).toEqual({ name: "home" });
    expect(parseHash(href.chapter("serie-a", "inter", "ch6"))).toEqual({ name: "club", league: "serie-a", club: "inter", chapter: "ch6" });
  });

  it("round-trips comparison links", () => {
    const a = { league: "premier-league", club: "arsenal" };
    const b = { league: "serie-a", club: "inter" };
    expect(parseHash(href.compare())).toEqual({ name: "compare" });
    expect(parseHash(href.compare(a))).toEqual({ name: "compare", a });
    expect(parseHash(href.compare(a, b))).toEqual({ name: "compare", a, b });
  });

  it("treats chapters as positions within one club page", () => {
    expect(routeKey(parseHash("#/serie-a/inter/ch6"))).toBe(routeKey(parseHash("#/serie-a/inter")));
  });
});
