// Le module garde une mémoire de session : chaque test repart d'un module neuf.

const mockBase = new Map<string, string>();

jest.mock("@/db/database", () => ({
  lireMeta: jest.fn(async (cle: string) => mockBase.get(cle) ?? null),
  ecrireMeta: jest.fn(async (cle: string, valeur: string) => {
    mockBase.set(cle, valeur);
  }),
}));

type Module = typeof import("@/db/catalogue-distant");

function charger(): Module {
  let m!: Module;
  jest.isolateModules(() => {
    m = require("@/db/catalogue-distant");
  });
  return m;
}

function reponse(status: number, corps?: unknown, etag?: string) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => corps,
    headers: { get: (n: string) => (n === "ETag" ? (etag ?? null) : null) },
  };
}

const fetchMock = jest.fn();

beforeEach(() => {
  mockBase.clear();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe("catalogueEnCache", () => {
  it("analyse le cache une seule fois et renvoie le même tableau", async () => {
    mockBase.set("catalogue_distant", JSON.stringify([{ id: "a", nom: "A" }]));
    const { catalogueEnCache } = charger();
    const premier = await catalogueEnCache();
    mockBase.set("catalogue_distant", JSON.stringify([{ id: "b", nom: "B" }]));
    expect(await catalogueEnCache()).toBe(premier);
    expect(premier.map((j) => j.id)).toEqual(["a"]);
  });

  it("renvoie une liste vide sans cache ou si le cache est abîmé", async () => {
    expect(await charger().catalogueEnCache()).toEqual([]);
    mockBase.set("catalogue_distant", "{pas du json");
    expect(await charger().catalogueEnCache()).toEqual([]);
  });
});

describe("rafraichirCatalogue", () => {
  it("renvoie le catalogue frais, le met en cache et en mémoire", async () => {
    fetchMock.mockResolvedValue(reponse(200, [{ id: "a", nom: "A" }, { id: "x" }], '"v1"'));
    const { rafraichirCatalogue, catalogueEnCache } = charger();
    const frais = await rafraichirCatalogue();
    expect(frais?.map((j) => j.id)).toEqual(["a"]);
    expect(await catalogueEnCache()).toBe(frais);
    expect(mockBase.get("catalogue_signature")).toBe('"v1"');
  });

  it("ne fait qu'une requête réussie par session", async () => {
    fetchMock.mockResolvedValue(reponse(200, [{ id: "a", nom: "A" }]));
    const { rafraichirCatalogue } = charger();
    const premier = await rafraichirCatalogue();
    expect(await rafraichirCatalogue()).toBe(premier);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("après un 304, ne redemande pas pendant la session", async () => {
    mockBase.set("catalogue_distant", "[]");
    mockBase.set("catalogue_signature", '"v1"');
    fetchMock.mockResolvedValue(reponse(304));
    const { rafraichirCatalogue } = charger();
    expect(await rafraichirCatalogue()).toBeNull();
    expect(await rafraichirCatalogue()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].headers["If-None-Match"]).toBe('"v1"');
  });

  it("après un échec réseau, retente à l'appel suivant", async () => {
    fetchMock
      .mockRejectedValueOnce(new Error("hors ligne"))
      .mockResolvedValueOnce(reponse(200, [{ id: "a", nom: "A" }]));
    const { rafraichirCatalogue } = charger();
    expect(await rafraichirCatalogue()).toBeNull();
    expect((await rafraichirCatalogue())?.map((j) => j.id)).toEqual(["a"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("après une erreur du serveur ou une réponse invalide, retente aussi", async () => {
    fetchMock
      .mockResolvedValueOnce(reponse(500))
      .mockResolvedValueOnce(reponse(200, { pas: "une liste" }))
      .mockResolvedValueOnce(reponse(200, [{ id: "a", nom: "A" }]));
    const { rafraichirCatalogue } = charger();
    expect(await rafraichirCatalogue()).toBeNull();
    expect(await rafraichirCatalogue()).toBeNull();
    expect(await rafraichirCatalogue()).not.toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(mockBase.has("catalogue_distant")).toBe(true);
  });
});
