-- Migratie 14 (fase 2, blok S7a): twee indexen bij de chat (Performance Advisor op het testproject, 13 december).
-- Als iemand zijn account verwijdert, zet de database paar_b en gemaakt_door in intern.gesprekken op null; zonder index
-- moet hij daarvoor alle gesprekken doorlopen. paar_a valt al onder de unieke index gesprekken_twee (paar_a, paar_b).
create index gesprekken_paar_b on intern.gesprekken (paar_b);
create index gesprekken_gemaakt_door on intern.gesprekken (gemaakt_door);
