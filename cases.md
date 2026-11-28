# Případy: lajky

Požadavek od product ownera:

> Lidi chtějí dát najevo, že se jim quack líbí, aniž by museli odpovídat. Chci u každého quacku tlačítko na lajk a počet lajků. Každý může quack lajknout jen jednou a lajk zase vzít zpět.

Každý případ níže má svůj test. Testy jsou spec: když se s tímhle souborem rozcházejí, platí testy a soubor se opraví.

## Rozhodnutí z upřesňování

| Otázka                                  | Rozhodnutí                                                                                                                                 |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Smím lajknout vlastní quack?            | Ano. Je to běžné a zákaz by nic nechránil.                                                                                                 |
| Lajky na odpovědích?                    | Ano. Odpověď je taky quack, má stejné tlačítko i počet.                                                                                    |
| Smazaný quack (tombstone)?              | Nedá se lajknout ani odlajknout (409, stejně jako odpověď na smazaný quack). Při smazání se jeho lajky smažou s ním a tombstone ukazuje 0. |
| Odhlášený návštěvník?                   | 401, stejně jako u všeho ostatního. Feed odhlášený stejně nevidí.                                                                          |
| Vidím, že jsem lajknul?                 | Ano. Tlačítko je přepínač (`aria-pressed`) a API vrací u každého quacku `likedByMe`.                                                       |
| Lajk podruhé?                           | Nic se nestane a počet zůstane. Lajk je idempotentní (`PUT`), není to chyba.                                                               |
| Odlajknout quack, který jsem nelajknul? | Nic se nestane (`DELETE` je idempotentní), cizí lajky zůstanou.                                                                            |
| Smí admin odebrat cizí lajk?            | Ne. Lajk patří tomu, kdo ho dal. Uživatel se bere ze session, nikdy z URL ani těla.                                                        |
| Ukázat 0?                               | Ano, počet je vidět vždy, i nula.                                                                                                          |
| Kdo lajknul (seznam lidí)?              | Mimo rozsah (bonus).                                                                                                                       |
| Ostatní diváci vidí můj lajk okamžitě?  | Ne, až při dalším načtení (refetch při návratu na tab). Realtime je mimo rozsah.                                                           |

## API

- `PUT /api/quacks/:id/like`: dá lajk přihlášeného uživatele, vrací `200 { likeCount, likedByMe }`.
- `DELETE /api/quacks/:id/like`: vezme ho zpět, vrací `200 { likeCount, likedByMe }`.
- Každý quack v odpovědích (feed, vlákno, odpovědi, nově vytvořený quack) má `likeCount` a `likedByMe`.

## Pravidla (unit testy)

Backend, `QuacksService` s mockovaným repozitářem:

1. **Lajk ukládá přihlášený uživatel.** Given quack existuje, when uživatel `u1` lajkne, then repozitář dostane lajk od `u1` (ze session) a služba vrátí nový stav `{ likeCount, likedByMe }`.
2. **Lajk neexistujícího quacku.** Given quack neexistuje, when ho někdo lajkne, then 404 a nic se neuloží.
3. **Lajk smazaného quacku.** Given quack je tombstone, when ho někdo lajkne, then 409 a nic se neuloží.
4. **Odlajknutí bere zpět jen můj lajk.** Given quack existuje, when `u1` odlajkne, then repozitář smaže lajk `u1` a služba vrátí nový stav.
5. **Odlajknutí neexistujícího nebo smazaného quacku.** 404, resp. 409, a nic se nesmaže.

Backend, `QuackResponseDto`:

6. **Tombstone nic neprozradí.** Given smazaný quack, when se převádí na odpověď, then `likeCount` je 0 a `likedByMe` false.
7. **Živý quack nese stav lajků.** Given quack se 3 lajky, které jsem dal i já, then odpověď má `likeCount: 3`, `likedByMe: true`.

Frontend, `applyLike` (optimistická změna v cache):

8. **Lajk přidá jedničku.** Given `0, nelajknuto`, when lajknu, then `1, lajknuto`.
9. **Lajk podruhé nic nezmění.** Given `1, lajknuto`, when lajknu, then pořád `1, lajknuto`.
10. **Odlajknutí ubere jedničku.** Given `2, lajknuto`, when odlajknu, then `1, nelajknuto`.
11. **Odlajknutí nelajknutého nic nezmění** a počet nikdy nejde pod nulu.

Frontend, `QuackLikeButton`:

12. **Tlačítko ukazuje stav.** Given `likeCount: 3, likedByMe: false`, then tlačítko „Like“ ukazuje 3 a není stisknuté (`aria-pressed="false"`).
13. **Klik lajkne hned.** When kliknu na nestisknuté tlačítko, then ukazuje o jedna víc, je stisknuté a zavolá se `likeQuack`.
14. **Klik na stisknuté odlajkne.** Then ukazuje o jedna míň, není stisknuté a zavolá se `unlikeQuack`.

## Chování API (integrační testy)

15. **Nový quack má 0 lajků.** Given nový quack, when ho kdokoli načte, then `likeCount: 0`, `likedByMe: false`. Platí i pro odpověď na `POST /quacks`.
16. **Lajk.** When Bob dá `PUT /like` na Alicin quack, then 200 `{ likeCount: 1, likedByMe: true }`. Ve feedu ho Bob vidí s `1, true`, Alice s `1, false`.
17. **Jen jednou.** When Bob lajkne dvakrát, then oba požadavky 200 a počet je 1.
18. **Jen jednou, i souběžně.** When Bob pošle dva lajky zároveň, then žádný 500 a počet je 1. Hlídá to databáze, ne kód.
19. **Víc lidí.** When lajknou Bob i Alice, then počet je 2 a každý vidí `likedByMe: true`.
20. **Odlajknutí.** Given Bob lajknul, when dá `DELETE /like`, then 200 `{ likeCount: 0, likedByMe: false }` a feed ukazuje 0.
21. **Odlajknutí bere jen můj lajk.** Given lajknuli Bob i Alice, when Bob odlajkne, then počet je 1 a Alice má pořád `likedByMe: true`.
22. **Odlajknutí bez lajku.** Given Bob nelajknul, when dá `DELETE /like`, then 200 a počet se nezmění.
23. **Vlastní quack.** Alice smí lajknout svůj quack (200, počet 1).
24. **Odpověď.** Bob lajkne odpověď, then vlákno (`GET /quacks/:id`) ukazuje u odpovědi `1, true`.
25. **Vlákno.** `GET /quacks/:id` ukazuje stav lajků i u hlavního quacku.
26. **Odhlášený.** `PUT` i `DELETE` na `/like` vrací 401.
27. **Neexistující quack.** `PUT` i `DELETE` vrací 404.
28. **Smazaný quack s odpověďmi.** Given lajknutý quack s odpovědí, when ho autor smaže, then tombstone má `likeCount: 0`, `likedByMe: false` a `PUT` i `DELETE` na `/like` vrací 409.
29. **Smazání lajknutého quacku bez odpovědí.** Given lajknutý quack, when ho autor smaže, then 204 (lajky nebrání smazání) a quack je pryč (404).

## End-to-end (Playwright)

30. **Lajk a odlajk v prohlížeči.** Given Alice napsala quack. When se přihlásí Bob, otevře feed a klikne u quacku na „Like“, then tlačítko je stisknuté a ukazuje 1. When stránku obnoví, then pořád 1 a stisknuté (uložilo se). When klikne znovu, then 0 a nestisknuté.
31. **Lajk je vidět ostatním.** Given Bob lajknul Alicin quack, when Alice otevře feed, then vidí u quacku 1 a tlačítko není stisknuté.
