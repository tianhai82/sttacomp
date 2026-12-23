---- MODULE a_proofs ----
\* Proofs for translation a of draw-6: opposite-half separation holds in every state.
EXTENDS SpexStatements_a, TLAPS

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
====
