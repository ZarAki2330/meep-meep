// lib/catalogue.ts
// La logique pure du catalogue « tout prêt » distant : valider ce que le
// serveur renvoie, puis le fusionner avec la bibliothèque livrée dans l'app.
//
// Le téléchargement, le cache en base et la mémoire de session vivent dans
// `db/catalogue-distant.ts` : `lib/` reste sans base ni état, donc testable.

import { BIBLIOTHEQUE } from "@/data/bibliotheque";
import { type Jeu } from "@/data/jeux";

/**
 * Fusionne la bibliothèque livrée et le catalogue distant : le distant prime
 * par identifiant. Il peut donc ajouter de nouveaux jeux ou corriger un jeu
 * déjà livré, sans jamais toucher aux jeux que l'utilisateur a ajoutés en base.
 */
export function fusionnerBibliotheque(distant: Jeu[]): Jeu[] {
  const parId = new Map<string, Jeu>();
  for (const j of BIBLIOTHEQUE) parId.set(j.id, j);
  for (const j of distant) parId.set(j.id, j);
  return [...parId.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

/**
 * Valide la réponse du serveur. Renvoie `null` si ce n'est pas une liste ;
 * sinon, ne garde que les entrées ayant au moins un id et un nom (validation
 * minimale : une entrée abîmée est écartée, pas tout le catalogue).
 */
export function validerCatalogue(donnees: unknown): Jeu[] | null {
  if (!Array.isArray(donnees)) return null;
  return donnees.filter(
    (j): j is Jeu =>
      typeof j === "object" &&
      j !== null &&
      typeof (j as Partial<Jeu>).id === "string" &&
      typeof (j as Partial<Jeu>).nom === "string",
  );
}
