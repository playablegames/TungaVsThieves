# Tunga online — what bots understand in typed chat

Printed from `src/rules/words.cases.ts` by `npx tsx scripts/chat-words-doc.mts`. Every line below is a test (`src/rules/words.test.ts`).
People always read the exact words. Bots read the meaning on the right. "—" = bots hear nothing (people still read it).
The table in every example: You, Riya, Dev, Asha, Kiran, Om.
275 lines, English and Hinglish.


## Claim your own role (§0, §1)

| Typed | When | Bots hear |
|---|---|---|
| I'm Kisaan |  | I am Kisaan |
| i am the kisan |  | I am Kisaan |
| main Baba hoon |  | I am Baba |
| mai sarpanch hu |  | I am Sarpanch |
| Teacher here |  | I am Teacher |
| im police |  | I am Police |
| I am the doctor guys |  | I am Doctor |
| NRI hoon main |  | I am NRI |
| main deewani hu |  | I am Deewani |
| I'm Lootera lol |  | I am Lootera |
| Kisaan |  | I am Kisaan |

## Claim your side: village / not a thief (§0, §1, plead §7 §9)

| Typed | When | Bots hear |
|---|---|---|
| I'm a villager |  | I am with the village |
| I'm with the village |  | I am with the village |
| main gaonwala hoon |  | I am with the village |
| I'm not a thief |  | I am with the village |
| main chor nahi hoon |  | I am with the village |
| mai chor nahi hu yaar |  | I am with the village |
| I'm innocent |  | I am with the village |
| trust me |  | I am with the village |
| mujhpe bharosa karo, mera bharosa karo |  | I am with the village |
| not me |  | I am with the village |
| main nahi |  | I am with the village |
| I'm clean |  | I am with the village |
| don't vote me |  | I am with the village |
| mujhe vote mat karo |  | I am with the village |
| mujhe mat maaro |  | I am with the village |
| I'm not chor |  | I am with the village |

## Accuse someone (§0, §4-§7, §13)

| Typed | When | Bots hear |
|---|---|---|
| Riya is a thief |  | Riya is a thief |
| riya chor hai |  | Riya is a thief |
| riyaaa chorrr |  | Riya is a thief |
| Dev is sus |  | Dev is a thief |
| dev is so suspicious |  | Dev is a thief |
| asha is fishy |  | Asha is a thief |
| I think Kiran is the thief |  | Kiran is a thief |
| mujhe lagta hai Om chor hai |  | Om is a thief |
| Riya is lying |  | Riya is a thief |
| riya jhooth bol rahi hai |  | Riya is a thief |
| dev jhoota hai |  | Dev is a thief |
| Riya is a liar |  | Riya is a thief |
| Riya is Daku |  | Riya is Daku |
| riya lootera hai |  | Riya is Lootera |
| dev gunda hai |  | Dev is Gunda |
| Riya is the Chor |  | Riya is a thief |
| Riya and Dev are thieves |  | Riya is a thief · Dev is a thief |
| riya aur dev chor hai |  | Riya is a thief · Dev is a thief |
| don't trust Riya |  | Riya is a thief |
| riya pe bharosa mat karo |  | Riya is a thief |
| Riya is not a villager |  | Riya is a thief |
| riya kisaan nahi hai |  | Riya is a thief |
| Riya is fake |  | Riya is a thief |
| Dev gaddar hai |  | Dev is a thief |

## Vouch for someone (§0, §6)

| Typed | When | Bots hear |
|---|---|---|
| Riya is clean |  | Riya is with the village |
| riya sahi hai |  | Riya is with the village |
| I trust Dev |  | Dev is with the village |
| dev pe bharosa hai |  | Dev is with the village |
| Asha is with me |  | Asha is with the village |
| asha apni hai |  | Asha is with the village |
| Riya is not a thief |  | Riya is with the village |
| riya chor nahi hai |  | Riya is with the village |
| Riya is innocent |  | Riya is with the village |
| Riya is Kisaan |  | Riya is with the village |
| Riya is not Daku |  | Riya is with the village |
| Riya and Dev are clean |  | Riya is with the village · Dev is with the village |
| Kiran is legit |  | Kiran is with the village |
| Om is good |  | Om is with the village |

## Your Stones (§0, §2, §3, §8)

| Typed | When | Bots hear |
|---|---|---|
| I have a Stone |  | I have a Stone |
| I got a stone |  | I have a Stone |
| stone mere paas hai |  | I have a Stone |
| mujhe stone mila |  | I have a Stone |
| I have the Tunga Stone |  | I have the Tunga Stone |
| Bhadra mere paas hai |  | I have the Bhadra Stone |
| I have both stones |  | I have the Tunga Stone · I have the Bhadra Stone |
| dono stone mere paas |  | I have the Tunga Stone · I have the Bhadra Stone |
| I have no stone |  | I have no Stone |
| I don't have the stone |  | I have no Stone |
| mere paas stone nahi hai |  | I have no Stone |
| stone nahi hai |  | I have no Stone |
| I never had a stone |  | I have no Stone |
| I don't have the Tunga stone |  | I do not have the Tunga Stone |
| I lost my stone |  | I have no Stone |
| mera stone kho gaya |  | I have no Stone |
| got a stone in bhukamp |  | I have a Stone |
| I took the stone to keep it safe |  | I have a Stone |

## Someone else's Stones (§0, §2-§5, §13)

| Typed | When | Bots hear |
|---|---|---|
| Riya has a Stone |  | Riya has a Stone |
| riya ke paas stone hai |  | Riya has a Stone |
| Riya has the Bhadra stone |  | Riya has the Bhadra Stone |
| Dev has no stone |  | Dev has no Stone |
| dev ke paas stone nahi hai |  | Dev has no Stone |
| The stone went to Riya |  | Riya has a Stone |
| stone riya ke paas gaya |  | Riya has a Stone |
| I passed the stone to Dev |  | Dev has a Stone |
| I passed it to Dev |  | Dev has a Stone |
| maine dev ko stone diya |  | Dev has a Stone |
| riya ko de diya woh |  | Riya has a Stone |
| Riya stole my stone |  | Riya is a thief · Riya has a Stone |
| riya ne mera stone churaya |  | Riya is a thief · Riya has a Stone |
| Asha took my stone, she's a thief |  | Asha is a thief · Asha has a Stone |
| Riya has both stones |  | Riya has the Tunga Stone · Riya has the Bhadra Stone |
| Riya is a thief with a stone |  | Riya has a Stone · Riya is a thief |

## Questions to a player (§0, §12)

| Typed | When | Bots hear |
|---|---|---|
| Riya, do you have a stone? |  | Riya, do you have a Stone? |
| riya stone hai kya? |  | Riya, do you have a Stone? |
| dev ke paas stone hai? |  | Dev, do you have a Stone? |
| Riya what's your role? |  | Riya, what is your role? |
| riya tum kaun ho? |  | Riya, what is your role? |
| dev kya ho tum? |  | Dev, what is your role? |
| Asha, who are you? |  | Asha, what is your role? |
| is Riya the thief? |  | Riya, what is your role? |
| Riya are you Kisaan? |  | Riya, what is your role? |
| what's your role? | whispering to Riya | Riya, what is your role? |
| stone hai tumhare paas? | whispering to Dev | Dev, do you have a Stone? |
| who has the stone? |  | — |
| kiske paas stone hai? |  | — |
| who is the thief? |  | — |

## Answering a question put to you (§0)

| Typed | When | Bots hear |
|---|---|---|
| yes | after Riya asked your stone | I have a Stone |
| haan | after Riya asked your stone | I have a Stone |
| haan hai | after Riya asked your stone | I have a Stone |
| no | after Riya asked your stone | I have no Stone |
| nahi | after Riya asked your stone | I have no Stone |
| nope | after Riya asked your stone | I have no Stone |
| Kisaan | after Riya asked your role | I am Kisaan |
| I'm Baba | after Riya asked your role | I am Baba |
| villager | after Riya asked your role | I am with the village |
| why do you ask? you're the thief | after Riya asked your role | Riya is a thief |
| good game everyone | after Riya asked your role | — |
| good luck | after Riya asked your stone | — |
| villager hu | after Riya asked your role | I am with the village |

## Kundli reports: what someone's role is (§4, §6)

| Typed | When | Bots hear |
|---|---|---|
| Kundli: Riya is Daku |  | My Kundli: Riya is Daku |
| my kundli says riya is kisaan |  | My Kundli: Riya is Kisaan |
| maine dev ki kundli dekhi, woh lootera hai |  | My Kundli: Dev is Lootera |
| I checked Asha, she's Teacher |  | My Kundli: Asha is Teacher |
| saw riya's role - chor |  | My Kundli: Riya is Chor |

## Talashi reports: what someone holds (§4)

| Typed | When | Bots hear |
|---|---|---|
| Talashi: Riya has Faisla and Kundli |  | My Talashi: Riya holds faisla + kundli |
| riya ke paas teer kaman hai |  | My Talashi: Riya holds teer kaman |
| Dev holds Dal Badal |  | My Talashi: Dev holds dal badal |
| my talashi - asha has a stone |  | My Talashi: Asha holds tunga stone |
| Riya has hera pheri |  | My Talashi: Riya holds hera pheri |

## Votes: Faisla, the final vote, Teer Kaman (§7, §9, §13)

| Typed | When | Bots hear |
|---|---|---|
| vote Riya |  | Riya is a thief |
| riya ko vote karo |  | Riya is a thief |
| kick Dev |  | Dev is a thief |
| dev ko nikalo |  | Dev is a thief |
| everyone vote Asha |  | Asha is a thief |
| shoot Riya |  | Riya is a thief |
| don't vote Riya |  | Riya is with the village |
| riya ko mat nikalo |  | Riya is with the village |
| don't shoot me I'm Kisaan |  | I am Kisaan |

## Agree / back someone up (§0)

| Typed | When | Bots hear |
|---|---|---|
| +1 | after Asha said something | Riya is a thief |
| agree | after Asha said something | Riya is a thief |
| same | after Asha said something | Dev is with the village |
| true | after Asha said something | Dev has a Stone |
| 👍 | after Asha said something | Riya is a thief |
| bilkul sahi | after Asha said something | Riya is a thief |
| Asha is right | after Asha said something | Riya is with the village |
| asha sahi bol rahi hai | after Asha said something | Riya is with the village |
| agree with Asha | after Asha said something | Riya is with the village |
| true | after Riya said something | Riya is with the village |

## Disagree / call a lie (§0, §4-§6)

| Typed | When | Bots hear |
|---|---|---|
| that's a lie | after Riya said something | Riya is a thief |
| jhooth | after Riya said something | Riya is a thief |
| galat | after Asha said something | Dev is with the village |
| 👎 | after Asha said something | Dev is with the village |
| no | after Asha said something | Dev is a thief |
| wrong | after Asha said something | Dev has no Stone |
| lie! I'm not a thief | after Riya said something | I am with the village · Riya is a thief |
| bakwas | after Riya said something | I am with the village · Riya is a thief |
| I never had it | after Riya said something | I have no Stone |
| you're lying | whispering to Riya | Riya is a thief |
| disagree | after Riya said something | Dev is with the village |

## Two things in one line

| Typed | When | Bots hear |
|---|---|---|
| I'm Kisaan and Riya is lying |  | I am Kisaan · Riya is a thief |
| main Baba hoon, dev chor hai |  | I am Baba · Dev is a thief |
| I have the stone but Dev is sus |  | I have a Stone · Dev is a thief |
| riya sahi hai par dev jhootha hai |  | Riya is with the village · Dev is a thief |
| Kundli: Riya is Daku. vote her |  | My Kundli: Riya is Daku · Riya is a thief |

## Reactions (§0, §5, §7, §14)

| Typed | When | Bots hear |
|---|---|---|
| lol |  | 😁 |
| 😂😂 |  | 😁 |
| yayy |  | 😁 |
| 😭 |  | 😭 |
| noooo |  | 😭 |
| omg |  | 😱 |
| 😱 |  | 😱 |
| 🙄 |  | 🙄 |
| 😤 |  | 😤 |
| shh |  | 🤫 |

## Small talk: people read it, bots hear nothing

| Typed | When | Bots hear |
|---|---|---|
| hi everyone |  | — |
| good game |  | — |
| my turn takes forever |  | — |
| wait |  | — |

## Real-style lines, batch 1 (slang, Hinglish, mixed)

| Typed | When | Bots hear |
|---|---|---|
| bro riya is 100% chor |  | Riya is a thief |
| dev bhai tu chor hai na |  | Dev is a thief |
| asha seems shady to me |  | Asha is a thief |
| i swear im kisaan |  | I am Kisaan |
| kasam se main teacher hu |  | I am Teacher |
| guys im the police trust me |  | I am Police · I am with the village |
| riya pakka chor hai |  | Riya is a thief |
| om is acting weird |  | Om is a thief |
| kiran is definitely villager |  | Kiran is with the village |
| dev is on our side |  | Dev is with the village |
| stone hai mere pass |  | I have a Stone |
| i got tunga |  | I have the Tunga Stone |
| kisi ke paas stone hai? |  | — |
| riya tere paas stone hai kya |  | Riya, do you have a Stone? |
| dev do u have stone |  | Dev, do you have a Stone? |
| asha role batao |  | Asha, what is your role? |
| om tu kon hai |  | Om, what is your role? |
| vote out riya |  | Riya is a thief |
| sab riya ko vote do |  | Riya is a thief |
| let's kick dev |  | Dev is a thief |
| riya ne stone chheen liya |  | Riya is a thief · Riya has a Stone |
| dev robbed me |  | Dev is a thief |
| i gave the stone to asha |  | Asha has a Stone |
| stone asha ko pass kiya |  | Asha has a Stone |
| my kundli on dev: gunda |  | My Kundli: Dev is Gunda |
| kundli kiya riya pe, kisaan nikli |  | My Kundli: Riya is Kisaan |
| riya has faisla |  | My Talashi: Riya holds faisla |
| no stone with me |  | I have no Stone |
| mere paas kuch nahi hai |  | I have no Stone |
| dev is innocent bro |  | Dev is with the village |
| asha is not lying |  | Asha is with the village |
| riya sach bol rahi hai |  | Riya is with the village |
| i believe kiran |  | Kiran is with the village |
| om ko chhod do |  | Om is with the village |
| dont kill me |  | I am with the village |
| main gaon ka hoon |  | I am with the village |
| haha riya |  | 😁 |
| 😭😭 my stone |  | 😭 |
| kya bakwas hai |  | 🙄 |
| riya and asha both sus |  | Riya is a thief · Asha is a thief |
| dev ya om, ek chor hai |  | — |
| im baba, riya is daku |  | I am Baba · Riya is Daku |
| riya teacher nahi hai, jhooth |  | Riya is a thief |
| two people cant both be kisaan |  | — |
| riya claimed kisaan but im kisaan |  | I am Kisaan |
| dev passed me the stone |  | I have a Stone |
| asha has no stones |  | Asha has no Stone |
| kiran ke paas bhadra hai |  | Kiran has the Bhadra Stone |
| teer kaman on riya, she is chor |  | Riya is a thief |
| riya chor h |  | Riya is a thief |

## Real-style lines, batch 2 (first scored 28/40 before fixes)

| Typed | When | Bots hear |
|---|---|---|
| riya 💀 chor confirmed |  | Riya is a thief |
| dev kuch toh gadbad hai |  | Dev is a thief |
| om sus af |  | Om is a thief |
| kiran is a villager i checked |  | Kiran is with the village |
| i'm doctor fr |  | I am Doctor |
| mai toh kisaan hu bhai |  | I am Kisaan |
| asha has tunga stone |  | Asha has the Tunga Stone |
| dev k paas stone h |  | Dev has a Stone |
| kiske pass hai stone |  | — |
| riya stone diya kisi ko? |  | Riya, do you have a Stone? |
| om ka role kya hai |  | Om, what is your role? |
| asha tum villager ho? |  | Asha, what is your role? |
| dev ko bahar karo |  | Dev is a thief |
| everyone vote dev pls |  | Dev is a thief |
| not riya, she's clean |  | Riya is with the village |
| riya pe shak hai |  | Riya is a thief |
| i dont trust om at all |  | Om is a thief |
| asha meri dost hai |  | Asha is with the village |
| kiran ne mera stone le liya |  | Kiran is a thief · Kiran has a Stone |
| stone gaya |  | I have no Stone |
| i still have the stone |  | I have a Stone |
| no stones here |  | I have no Stone |
| kundli - om villager |  | Om is with the village |
| checked dev: daku |  | My Kundli: Dev is Daku |
| talashi on asha: bhukamp, teer kaman |  | My Talashi: Asha holds bhukamp + teer kaman |
| haan bhai sahi baat |  | — |
| nahi yaar galat hai |  | — |
| riya tu jhoothi hai |  | Riya is a thief |
| dev is telling the truth |  | Dev is with the village |
| i'm not lying |  | I am with the village |
| sorry |  | — |
| gg wp |  | 😁 |
| bruh |  | — |
| ok i pass |  | — |
| who shot riya |  | — |
| om ne teer kaman maara mujhpe |  | — |
| riya dev dono chor |  | Riya is a thief · Dev is a thief |
| dev is kisaan not riya |  | Dev is with the village · Riya is a thief |
| mera vote asha ko |  | Asha is a thief |
| bhai mujhe kuch nahi pata |  | — |
