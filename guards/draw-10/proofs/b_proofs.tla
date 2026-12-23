---- MODULE b_proofs ----
\* Proofs for translation b of draw-10: keeps rule and agrees with translation a.
EXTENDS SpexStatements_b, FiniteSetTheorems, TLAPS

LEMMA RuleAnyState == \A s : RuleAt(s)
<1> SUFFICES ASSUME NEW s, NEW e \in Events, T!Legal(s, e), T!When(e), T!While(s, e)
             PROVE  T!Shall(s, e, T!Effect(s, e))
  BY DEF RuleAt
<1>1. e.event = "release_next" /\ s.remaining # {} BY DEF T!When, T!While
<1> QED BY <1>1 DEF T!Shall, T!Effect

THEOREM RuleProved == KeepsRule
<1>1. RuleAt(state) BY RuleAnyState
<1> QED BY <1>1, PTL DEF KeepsRule

Same(x, y) == y \in [remaining : SlotSets] /\ x = y.remaining

LEMMA StepSame ==
  ASSUME NEW x, NEW y, NEW e \in Events, Same(x, y)
  PROVE  Same(F!After(x, e), T!After(y, e))
<1>1. F!SlotFirst(x) = T!SlotFirst(y.remaining)
  BY Zenon DEF Same, F!SlotFirst, T!SlotFirst
<1>2. CASE e.event = "seed"
  <2>1. e.pool \in SlotSets BY <1>2 DEF Events
  <2> QED BY <1>2, <2>1 DEF Same, F!After, T!After
<1>3. CASE e.event = "release_next"
  <2>1. CASE x = {}
    BY <1>3, <2>1 DEF Same, F!After, T!After
  <2>2. CASE x # {}
    BY <1>1, <1>3, <2>2, FS_Subset, Zenon DEF Same, F!After, T!After, SlotSets
  <2> QED BY <2>1, <2>2
<1> QED BY <1>2, <1>3 DEF Events

LEMMA AgreeSame ==
  ASSUME NEW x, NEW y, Same(x, y)
  PROVE  AgreeAt(x, y)
<1>1. F!SlotFirst(x) = T!SlotFirst(y.remaining)
  BY Zenon DEF Same, F!SlotFirst, T!SlotFirst
<1> SUFFICES ASSUME NEW e \in Events
             PROVE /\ F!Legal(x, e) = T!Legal(y, e)
                   /\ F!Legal(x, e) =>
                        /\ (F!When(e) /\ F!While(x, e)) = (T!When(e) /\ T!While(y, e))
                        /\ F!Effect(x, e) = T!Effect(y, e)
                        /\ (F!When(e) /\ F!While(x, e)) =>
                             \A f \in Effects(e) : F!Shall(x, e, f) = T!Shall(y, e, f)
  BY DEF AgreeAt
<1>2. CASE e.event = "seed"
  BY <1>2 DEF Same, F!Legal, T!Legal, F!When, T!When, F!While, T!While, F!Effect, T!Effect
<1>3. CASE e.event = "release_next"
  <2>1. F!Legal(x, e) = T!Legal(y, e) BY DEF F!Legal, T!Legal
  <2>2. (F!When(e) /\ F!While(x, e)) = (T!When(e) /\ T!While(y, e))
    BY <1>3 DEF Same, F!When, T!When, F!While, T!While
  <2>3. F!Effect(x, e) = T!Effect(y, e)
    BY <1>1, <1>3, Zenon DEF Same, F!Effect, T!Effect
  <2>4. ASSUME F!When(e) /\ F!While(x, e), NEW f \in Effects(e)
        PROVE  F!Shall(x, e, f) = T!Shall(y, e, f)
    BY <1>1, <1>3, <2>4, Zenon DEF Same, F!Shall, T!Shall
  <2> QED BY <2>1, <2>2, <2>3, <2>4
<1> QED BY <1>2, <1>3 DEF Events

THEOREM AgreementProved == Agrees
<1>1. AgreeInit => Same(first, other) BY FS_EmptySet DEF AgreeInit, Same, F!Start, T!Start, SlotSets
<1>2. Same(first, other) /\ [AgreeNext]_<<first, other>> => Same(first, other)'
  BY StepSame DEF AgreeNext, Same
<1>3. Same(first, other) => AgreeAt(first, other) BY AgreeSame
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Agrees, AgreeSpec
====
