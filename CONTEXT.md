# PBL SO

PBL SO is a local-first parenting compass for preserving child observation evidence, agent-generated insights, and small PBL opportunities. It helps a parent keep a traceable loop from raw observation to interpretation to environment response.

## Language

**Parenting Compass**:
The product experience that helps a parent review observations, insights, and PBL opportunities in one local system.
_Avoid_: parenting notebook, ordinary notes app, course generator

**RawLog**:
The original observation record captured by a parent, web form, import, or agent before interpretation. It is treated as evidence for later insights.
_Avoid_: note, journal entry, event

**Insight**:
An agent-generated interpretation based on one or more RawLogs. It is not the fact itself; it is a traceable reading of the evidence.
_Avoid_: conclusion, diagnosis, label

**PBLOpportunity**:
A small project-based learning opportunity generated from one or more Insights. It suggests a timely next observation or environment support, not a full curriculum plan.
_Avoid_: lesson plan, course plan, project plan

**Source Snapshot**:
A copy of the referenced RawLog or Insight content captured at generation time. It keeps the evidence chain readable even if the source object changes or is soft-deleted later.
_Avoid_: cache, backup

**8 Dimensions**:
The stable observation framework used to classify Insights: body and senses, language and symbols, cognition and exploration, learning and execution, emotion and self, social relationships, creative expression, and parent/environment response.
_Avoid_: tags, categories

**Micro Project Opportunity**:
The user-facing meaning of a PBLOpportunity: a small, low-friction opening for the parent to observe or support the child right now.
_Avoid_: full PBL project, activity prescription

**Active Child**:
The current child selected by default for local browsing and API examples. The MVP assumes one active child in the UI while the data model supports multiple children.
_Avoid_: account, profile owner
