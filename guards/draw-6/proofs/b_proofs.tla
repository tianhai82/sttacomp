---- MODULE b_proofs ----
\* Proofs for translation b of draw-6: keeps rule and agrees with translation a.
EXTENDS SpexStatements_b, TLAPS

LEMMA RuleAnyState == \A s : RuleAt(s)
<1> SUFFICES ASSUME NEW s, NEW e \in Events, T!Legal(s, e), T!When(e), T!While(s, e)
             PROVE  T!Shall(s, e, T!Effect(s, e))
  BY DEF RuleAt
<1>1. CASE e.event = "place_winner"
  BY <1>1 DEF T!Legal, T!When, T!While, T!Shall, T!Effect
<1>2. CASE e.event = "place_runner_up"
  BY <1>2 DEF T!Legal, T!When, T!While, T!Shall, T!Effect
<1> QED BY <1>1, <1>2 DEF Events

THEOREM RuleProved == KeepsRule
<1>1. RuleAt(state) BY RuleAnyState
<1> QED BY <1>1, PTL DEF KeepsRule

\* State invariant relating translation a's two maps to translation b's record map.
Same(x, y) ==
  /\ x \in [winner : [Group -> Half \cup {Missing}], runnerUp : [Group -> Half \cup {Missing}]]
  /\ y \in [Group -> [w : Half \cup {Missing}, r : Half \cup {Missing}]]
  /\ \A g \in Group : x.winner[g] = y[g].w /\ x.runnerUp[g] = y[g].r

LEMMA StepSame ==
  ASSUME NEW x, NEW y, NEW e \in Events, Same(x, y)
  PROVE  Same(F!After(x, e), T!After(y, e))
<1>1. CASE e.event = "place_winner"
  <2>1. e.group \in Group /\ e.half \in Half BY <1>1 DEF Events
  <2> QED BY <1>1, <2>1 DEF Same, F!After, T!After
<1>2. CASE e.event = "place_runner_up"
  <2>1. e.group \in Group /\ e.half \in Half BY <1>2 DEF Events
  <2> QED BY <1>2, <2>1 DEF Same, F!After, T!After
<1> QED BY <1>1, <1>2 DEF Events

LEMMA AgreeSame ==
  ASSUME NEW x, NEW y, Same(x, y)
  PROVE  AgreeAt(x, y)
<1> SUFFICES ASSUME NEW e \in Events
             PROVE /\ F!Legal(x, e) = T!Legal(y, e)
                   /\ F!Legal(x, e) =>
                        /\ (F!When(e) /\ F!While(x, e)) = (T!When(e) /\ T!While(y, e))
                        /\ F!Effect(x, e) = T!Effect(y, e)
                        /\ (F!When(e) /\ F!While(x, e)) =>
                             \A f \in Effects(e) : F!Shall(x, e, f) = T!Shall(y, e, f)
  BY DEF AgreeAt
<1>1. CASE e.event = "place_winner"
  <2>1. e.group \in Group BY <1>1 DEF Events
  <2>2. F!Legal(x, e) = T!Legal(y, e) BY <1>1 DEF F!Legal, T!Legal
  <2>3. (F!When(e) /\ F!While(x, e)) = (T!When(e) /\ T!While(y, e))
    BY <1>1, <2>1 DEF Same, F!When, T!When, F!While, T!While
  <2>4. F!Effect(x, e) = T!Effect(y, e)
    BY <1>1, <2>1, Zenon DEF Same, F!Effect, T!Effect
  <2>5. ASSUME F!When(e) /\ F!While(x, e), NEW f \in Effects(e)
        PROVE  F!Shall(x, e, f) = T!Shall(y, e, f)
    BY <1>1, <2>1, <2>5, Zenon DEF Same, F!When, T!When, F!While, T!While, F!Shall, T!Shall, Effects
  <2> QED BY <2>2, <2>3, <2>4, <2>5
<1>2. CASE e.event = "place_runner_up"
  <2>1. e.group \in Group BY <1>2 DEF Events
  <2>2. F!Legal(x, e) = T!Legal(y, e) BY <1>2 DEF F!Legal, T!Legal
  <2>3. (F!When(e) /\ F!While(x, e)) = (T!When(e) /\ T!While(y, e))
    BY <1>2, <2>1 DEF Same, F!When, T!When, F!While, T!While
  <2>4. F!Effect(x, e) = T!Effect(y, e)
    BY <1>2, <2>1, Zenon DEF Same, F!Effect, T!Effect
  <2>5. ASSUME F!When(e) /\ F!While(x, e), NEW f \in Effects(e)
        PROVE  F!Shall(x, e, f) = T!Shall(y, e, f)
    <3>1. x.winner[e.group] # Missing /\ y[e.group].w # Missing
      BY <1>2, <2>1, <2>5 DEF Same, F!When, F!While
    <3> QED BY <1>2, <2>1, <2>5, <3>1, Zenon DEF Same, F!Shall, T!Shall, Effects
  <2> QED BY <2>2, <2>3, <2>4, <2>5
<1> QED BY <1>1, <1>2 DEF Events

THEOREM AgreementProved == Agrees
<1>1. AgreeInit => Same(first, other) BY DEF AgreeInit, Same, F!Start, T!Start
<1>2. Same(first, other) /\ [AgreeNext]_<<first, other>> => Same(first, other)'
  BY StepSame DEF AgreeNext, Same
<1>3. Same(first, other) => AgreeAt(first, other) BY AgreeSame
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Agrees, AgreeSpec
====
