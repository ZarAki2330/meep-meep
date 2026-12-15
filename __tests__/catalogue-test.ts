import { BIBLIOTHEQUE } from "@/data/bibliotheque";
import { type Jeu } from "@/data/jeux";
import { fusionnerBibliotheque, validerCatalogue } from "@/lib/catalogue";

describe("validerCatalogue", () => {
  it("refuse ce qui n'est pas une liste", () => {
    expect(validerCatalogue(null)).toBeNull();
    expect(validerCatalogue({ id: "a", nom: "A" })).toBeNull();
    expect(validerCatalogue("[]")).toBeNull();
  });

  it("écarte les entrées sans id ou sans nom, et garde les autres", () => {
    const valides = validerCatalogue([
      { id: "a", nom: "A" },
      { id: "b" },
      { nom: "C" },
      { id: 4, nom: "D" },
      null,
      "texte",
      { id: "e", nom: "E" },
    ]);
    expect(valides?.map((j) => j.id)).toEqual(["a", "e"]);
  });

  it("accepte une liste vide", () => {
    expect(validerCatalogue([])).toEqual([]);
  });
});

describe("fusionnerBibliotheque", () => {
  it("le distant prime sur la bibliothèque livrée, par identifiant", () => {
    const livre = BIBLIOTHEQUE[0];
    const corrige = { ...livre, description: "Corrigé à distance" } as Jeu;
    const fusion = fusionnerBibliotheque([corrige]);
    expect(fusion.filter((j) => j.id === livre.id)).toEqual([corrige]);
    expect(fusion).toHaveLength(BIBLIOTHEQUE.length);
  });

  it("ajoute les jeux nouveaux et trie par nom en français", () => {
    const nouveau = { ...BIBLIOTHEQUE[0], id: "jeu-nouveau-test", nom: "Ééé nouveau" } as Jeu;
    const fusion = fusionnerBibliotheque([nouveau]);
    expect(fusion).toHaveLength(BIBLIOTHEQUE.length + 1);
    const noms = fusion.map((j) => j.nom);
    expect(noms).toEqual([...noms].sort((a, b) => a.localeCompare(b, "fr")));
  });
});
