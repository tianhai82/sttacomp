---- MODULE a_proofs ----
\* Proofs for translation a of draw-10: cross-tab equality and SlotFirst release order.
EXTENDS SpexStatements_a, TLAPS

LEMMA RuleAnyState == \A s : RuleAt(s)
<1> SUFFICES ASSUME NEW s, NEW e \in Events, T!Legal(s, e), T!When(e), T!While(s, e)
             PROVE  T!Shall(s, e, T!Effect(s, e))
  BY DEF RuleAt
<1>1. e.event = "release_next" /\ s # {} BY DEF T!When, T!While
<1> QED BY <1>1 DEF T!Shall, T!Effect

THEOREM RuleProved == KeepsRule
<1>1. RuleAt(state) BY RuleAnyState
<1> QED BY <1>1, PTL DEF KeepsRule
====
