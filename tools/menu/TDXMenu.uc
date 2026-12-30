/**
 * The part of the in-game menu (F2) that runs the match: list of maps, rules, changing maps, alone or with friends.
 * One of these stands in every map from the map maker; every other map gets a TDXHost. tools/menu.py compiles it.
 * The host decides. A host refuses players whose game doesn't know a package, so this one is marked as private (TDXMenu.upkg) and never
 * talks over the network itself: players send their choice with the engine's own "mutate" message, and the host's answer travels in a text
 * field of the game that our maps don't use, TDGameReplicationInfo.sMapVariant.
 *
 * A map in the list:  id;modes;title;light,medium,heavy;entrances     The id of the game's own maps is * and the file name. The numbers of enemies are only for old maps.
 *                      entrances 2: the players can choose where to start. The game's own maps don't say it, see Entrances.
 * A choice:           id;mode;enemies;minutes;friends       enemies 0 normal, 1 few, 2 many      minutes 0: as the map says      friends 1: others can join
 */
class TDXMenu extends Info
	placeable;

/** The game's own maps. Modes: T Tango Hunt, O objectives (our maps), B Bomb Disarm, M mission, D Team Deathmatch, L Last Man Standing, A Attack and Defend */
var array<string> Stock;

// What the map maker knows about this map
var() int Light, Medium, Heavy, Spots, Minutes;
var() string Modes;
var() string Picks;                     // objectives of which only some take part: how many:which ones;...   for example 2:0,3,5   z after the number: extraction zones
var() string Goals;                     // what there is to do:  kind:which ones;...   for example Bomb:0,3;Papers:5;Kill:;Extract:7
var() int MapSee, MapShots, MapSteps, MapCalls;      // what enemies notice on this map, see SightReach; -1: no limit
var() array<string> Areas;              // spots whose enemy stays in a rectangle:  spot,x,y,half its width,half its depth
var string Todo;                        // what there is to do in this match:  kind,done,all/...
var bool bFoes;                         // there were enemies
var array<int> Out;                     // the ones that are not in this match

const SLOTS = 64;
var string Notice;            // shown to everybody
var string List[SLOTS];
var int Count;
var string Current;                     // the choice that is being played
var string Next;                        // chosen for after this round, or empty

var bool bEnded;
var int Seconds;                           // seconds until the change
var string Going;
var TDXMenuUI UI;

const PAGE = 8;                         // maps sent at a time: one message must stay short
var int First;
var string Heard;
var bool bGuest;                        // the host has this menu too, and we follow it
// What enemies notice, in units; -1: no limit, as in the game itself. Only the host's count
var int ShotReach, StepReach;           // how far they hear shots and steps
var int SightReach, CallReach;          // how far they see, and how near a comrade must be to learn about it
var bool bImmortal, bWasImmortal;       // nobody can kill or wound the players

struct Mind
{
	var TakedownAI_Cover Who;
	var float SawAt;                       // when this enemy or a comrade of the same squad last really saw its target
};
var array<Mind> Minds;
var array<TakedownAI_Cover> Known;      // already in the log

simulated function string MapName()
{
	local string S;

	if (Current != "") return Part(Current, 0);                 // as the host says
	S = string(WorldInfo.GetPackageName());
	return Left(S, 4) == "TDX_" ? Mid(S, 4) : "*" $ S;
}

/** A line of the text file TakedownGame\Localization\INT\TDXMaps.int, which tools\menu-list.ps1 writes; empty if there is none. */
simulated static function string Told(string Section, string K)
{
	local string S;

	S = Localize(Section, K, "TDXMaps");
	return (Left(S, 1) == "?" || Left(S, 1) == "<") ? "" : S;
}

/** All maps this PC knows */
simulated function OwnList()
{
	local int i;
	local string S;

	Count = 0;
	for (i = 0; i < SLOTS - Stock.Length - 1; i++)
	{
		S = Told("Maps", "Map" $ i);
		if (S == "") break;
		List[Count++] = S;
	}
	if (Modes != "" && Find(MapName()) < 0) List[Count++] = MapName() $ ";" $ Modes $ ";" $ MapName();
	for (i = 0; i < Stock.Length; i++) List[Count++] = Stock[i];
}

simulated function int Find(string Id)
{
	local int i;

	for (i = 0; i < Count; i++) if (Part(List[i], 0) ~= Id) return i;
	return -1;
}

simulated function string Title(string Id)
{
	local int i;

	i = Find(Id);
	return i < 0 ? Id : Part(List[i], 2);
}

simulated event PostBeginPlay()
{
	local TDXMutator M;
	local Mutator X;
	local string O;

	Super.PostBeginPlay();
	if (WorldInfo.NetMode != NM_Client) RemoteRole = ROLE_None;   // never sent over the network
	if (WorldInfo.NetMode != NM_DedicatedServer) SetTimer(0.5, true, nameof(FindPlayer));
	OwnList();
	if (WorldInfo.NetMode == NM_Client || WorldInfo.Game == none || WorldInfo.Game.Class == class'TDGame') return;      // a guest, or the main menu

	for (X = WorldInfo.Game.BaseMutator; X != none; X = X.NextMutator) if (TDXMutator(X) != none) M = TDXMutator(X);
	if (M == none)
	{
		M = Spawn(class'TDXMutator');
		M.NextMutator = WorldInfo.Game.BaseMutator;
		WorldInfo.Game.BaseMutator = M;
	}
	M.Menu = self;
	O = M.Options; if (O == "") O = WorldInfo.Game.ServerOptions;       // the second one only on a dedicated server
	Current = MapName() $ ";" $ ModeOf(WorldInfo.Game) $ ";" $ int(class'GameInfo'.static.ParseOption(O, "Foes")) $ ";" $ int(class'GameInfo'.static.ParseOption(O, "Mins"))
		$ ";" $ (WorldInfo.NetMode == NM_Standalone ? 0 : 1);


	SightReach = MapSee; ShotReach = MapShots; StepReach = MapSteps; CallReach = MapCalls;      // until TDXMenuUI.Reach says something else
	Rules();
	CountTodo();
	Publish();
	SetTimer(1.0, true, nameof(Watch));
	SetTimer(0.2, true, nameof(Senses));
}

/**
 * Can this enemy really see that player? The game's own check sometimes lets enemies see through every wall of the map (measured 2026-12-28 with
 * a player that a script controls), and it knows no distance. Glass doesn't hide anybody, closed doors do.
 */
static function bool Sees(Pawn Me, Pawn Seen, int Reach)
{
	local vector Eyes;

	Eyes = Me.Location + Me.BaseEyeHeight * vect(0,0,1);
	if (Reach >= 0 && VSize(Seen.Location - Me.Location) > Reach) return false;
	return ClearView(Me, Eyes, Seen.Location + Seen.BaseEyeHeight * vect(0,0,1)) || ClearView(Me, Eyes, Seen.Location + 0.4 * Seen.BaseEyeHeight * vect(0,0,1));
}

static function bool ClearView(Pawn Me, vector From, vector To)
{
	local Actor A;
	local vector L, N;

	foreach Me.TraceActors(class'Actor', A, L, N, To, From)
		if (WorldInfo(A) != none || (Pawn(A) == none && Volume(A) == none && Trigger(A) == none && !A.bHidden && !IsGlass(A))) return false;      // WorldInfo: the walls, which count as hidden
	return true;
}

static function bool IsGlass(Actor A)
{
	local StaticMeshComponent C;
	local MaterialInterface M;
	local int i;

	if (FracturedStaticMeshActor(A) != none) return true;
	if (InterpActor(A) != none) C = InterpActor(A).StaticMeshComponent;
	else if (StaticMeshActor(A) != none) C = StaticMeshActor(A).StaticMeshComponent;
	else if (KActor(A) != none) C = KActor(A).StaticMeshComponent;
	if (C == none || C.StaticMesh == none) return false;
	if (InStr(Caps(string(C.StaticMesh.Name)), "GLASS") >= 0) return true;
	for (i = 0; i < 8; i++)                                     // or everything on it can be seen through
	{
		M = C.GetMaterial(i);
		if (M == none) break;
		if (M.GetMaterial() == none || M.GetMaterial().BlendMode != BLEND_Translucent) return false;
	}
	return i > 0;
}

/** An enemy is about to notice somebody: is it true? If not, Senses keeps looking. */
function bool Notices(TakedownAI_Cover Me, Pawn Seen)
{
	if (Seen != none && !Sees(Me.Pawn, Seen, SightReach)) return false;
	if (Seen != none)
	{
		Reason(Me, "saw" @ Seen @ "at" @ int(VSize(Seen.Location - Me.Pawn.Location)));
		if (CallReach > 0) Call(Me, Seen);
	}
	return true;
}

/**
 * May this enemy choose a target? The game writes everybody it believes to be in view straight into each enemy's own list, without a word to
 * NotifyEnemyBecameVisible. What the squad knows is right: it only learns from sight, wounds and calls.
 */
function bool MayAim(TakedownAI_Cover Me)
{
	return Me.Squad != none && Me.Squad.GetNumEnemies() > 0;
}

function int MindOf(TakedownAI_Cover A)
{
	local int i;

	i = Minds.Find('Who', A);
	if (i >= 0) return i;
	i = Minds.Length; Minds.Length = i + 1;
	Minds[i].Who = A; Minds[i].SawAt = WorldInfo.TimeSeconds;
	return i;
}

/** Tells the comrades nearby. Only with a limit: without one the game joins enemies to squads that share everything they know. */
function Call(TakedownAI_Cover Me, Pawn Seen)
{
	local TakedownAI_Cover A;

	foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A)
		if (A != Me && A.Pawn != none && A.Enemy == none && !A.IsIncapacitated() && A.GetTeamNum() == Me.GetTeamNum() && VSize(A.Pawn.Location - Me.Pawn.Location) <= CallReach)
		{
			Reason(A, "was called by" @ Me.Name @ "at" @ int(VSize(A.Pawn.Location - Me.Pawn.Location)));
			A.ProcessStimulus(Seen, PT_Heard, 'Called');
		}
}

/** For the log: the first thing that alarmed each enemy */
function Reason(TakedownAI_Cover Me, string Why)
{
	if (Known.Find(Me) >= 0) return;
	Known.AddItem(Me);
	LogInternal("TDXMenu:" @ Me.Name @ "at" @ int(Me.Pawn.Location.X) $ "," $ int(Me.Pawn.Location.Y) $ "," $ int(Me.Pawn.Location.Z) @ Why @ "units," @ int(WorldInfo.TimeSeconds) @ "s");
}

/** Five times a second. Only for our own kinds of enemies, the only ones that ask Notices and MayAim. */
function Senses()
{
	local TDPlayerController P;
	local TakedownAI_Cover A, B;
	local Pawn Seen;
	local int i, k;
	local float Now;

	Now = WorldInfo.TimeSeconds;
	for (i = Minds.Length - 1; i >= 0; i--) if (Minds[i].Who == none || Minds[i].Who.Pawn == none) Minds.Remove(i, 1);
	foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A)
	{
		if (A.Pawn == none || A.IsIncapacitated() || (TDXBrain(A) == none && TDXSniper(A) == none && TDXPirate(A) == none)) continue;
		i = MindOf(A);
		if (A.Enemy == none || !MayAim(A))                          // knows of nobody: look around
		{
			Minds[i].SawAt = Now;
			foreach WorldInfo.AllPawns(class'Pawn', Seen)
				if (Seen.Controller != none && Seen.IsAliveAndWell() && !Seen.IsInvisible() && Seen.GetTeamNum() == 0 && A.IsEnemyVisible(Seen) && Sees(A.Pawn, Seen, SightReach)) { A.NotifyEnemyBecameVisible(Seen, 0); break; }
		}
		else if (A.IsEnemyVisible(A.Enemy) && Sees(A.Pawn, A.Enemy, SightReach))
		{
			for (k = 0; k < Minds.Length; k++) if (Minds[k].Who.Squad == A.Squad) Minds[k].SawAt = Now;
		}
		else if (Now - Minds[i].SawAt > 10)                         // the game's own time to forget; it doesn't count as long as it believes to see somebody
		{
			A.Squad.RemoveEnemy(A.Enemy); A.SelectTarget();
		}
	}
	if (CallReach >= 0) foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A) A.fNextMergeSquadsTime = WorldInfo.TimeSeconds + 5;      // no shared squads; 5 s after the limit is taken away the game does it again
	if (!bImmortal && !bWasImmortal) return;
	foreach WorldInfo.AllControllers(class'TDPlayerController', P) Protect(P, bImmortal);
	bWasImmortal = bImmortal;
}

/** Shots, grenades and falls do nothing to this player. */
function Protect(TDPlayerController P, bool bOn)
{
	local TDPawn B;
	local int i;

	P.bGodMode = bOn;
	B = TDPawn(P.Pawn);
	if (B == none) return;
	B.MaxFallSpeed = bOn ? 100000.0 : B.default.MaxFallSpeed;      // a fall kills without asking
	if (!bOn) return;
	for (i = 0; i < ArrayCount(B.DamageAreas); i++) B.DamageAreas[i].WoundModifier = 0;       // hits still leave wounds, which slow down and add up
	B.bDamagedLegs = false; B.bDamaged = false;
}

function string ModeOf(GameInfo G)
{
	if (TDBombDisarmGame(G) != none) return Left(MapName(), 1) == "*" ? "B" : "O";
	if (TDTangoHuntGame(G) != none) return "T";
	if (TDMissionGame(G) != none) return "M";
	if (TDTeamDeathmatchGame(G) != none) return "D";
	if (TDLastManStanding(G) != none) return "L";
	return "A";
}

/** Prepares the match: number of enemies, time limit, and which parts of the map's logic run in this mode. */
function Rules()
{
	local TDTangoHuntGame G;
	local int Foes, Sum, Want, L, M, H, Mins;
	local bool bOurs;
	local string S;
	local array<SequenceObject> Found;
	local TDSeqCond_GameType C;

	Mins = int(Part(Current, 3)); bOurs = Class == class'TDXMenu';           // stands in the map
	if (TDSinglePlayerGame(WorldInfo.Game) != none && (Mins > 0 || bOurs)) TDGame(WorldInfo.Game).TimeLimit = Mins > 0 ? Mins : (Minutes > 0 ? Minutes : 60);
	if (TDSinglePlayerGame(WorldInfo.Game) != none) TDSinglePlayerGame(WorldInfo.Game).MapRotation.Length = 0;
	G = TDTangoHuntGame(WorldInfo.Game);
	if (G == none) return;

	L = Light; M = Medium; H = Heavy;
	if (!bOurs)
	{
		if (Find(MapName()) >= 0) S = Part(List[Find(MapName())], 3);
		if (S != "") { L = int(Bit(S, 0)); M = int(Bit(S, 1)); H = int(Bit(S, 2)); }
		else { L = G.EnemyCounts[0]; M = G.MediumEnemyCounts[0]; H = G.HeavyEnemyCounts[0]; }
	}
	Foes = int(Part(Current, 2)); Sum = L + M + H;
	if (Foes != 0 && Sum > 0)
	{
		Want = Foes == 1 ? Max(1, (Sum + 1) / 2) : (bOurs ? Spots : Sum * 4 / 3);       // few, or one on every spot
		M = M * Want / Sum; H = H * Want / Sum; L = Want - M - H;
	}
	G.EnemyCounts.Length = 0; G.MediumEnemyCounts.Length = 0; G.HeavyEnemyCounts.Length = 0;
	G.EnemyCounts.AddItem(L); G.MediumEnemyCounts.AddItem(M); G.HeavyEnemyCounts.AddItem(H);
	if (!bOurs) return;

	// The start logic waits for one exact mode: make that the mode we are in.
	WorldInfo.GetGameSequence().FindSeqObjectsByClass(class'TDSeqCond_GameType', true, Found);
	if (Found.Length > 0)
	{
		C = TDSeqCond_GameType(Found[0]);
		C.GameTypes[1] = G.Class; C.OutputLinks[1].LinkDesc = string(G.Class.Name);
	}
	if (TDBombDisarmGame(G) != none)
	{
		TDBombDisarmGame(G).BombsDifficulty = 99;
		Draw();
		if (Out.Length > 0) SetTimer(0.25, true, nameof(KeepOut));
		return;
	}

	// Tango Hunt on a map with objectives: none of them is there.
	Quiet(class'TDSeqEvent_ObjectiveCaptured'); Quiet(class'SeqEvent_TakeDamage'); Quiet(class'SeqEvent_LevelLoaded');
	Clear(true);
}

/** The match begins: makes the enemies here, as TDTangoHuntGame.SpawnBots does, but with our hearing (TDXBrain). The game then has none left to make. */
function MatchStarting()
{
	local TDTangoHuntGame G;
	local int i, Freq;
	local float F;

	if (WorldInfo.NetMode == NM_Client) return;
	Factories();
	G = TDTangoHuntGame(WorldInfo.Game);
	if (G == none || G.EnemyCounts.Length != 1 || G.MediumEnemyCounts.Length != 1 || G.HeavyEnemyCounts.Length != 1) return;      // see Rules
	for (i = 0; i < G.TangoLoadouts.Length; i++) F += G.TangoLoadouts[i].Frequency;
	Freq = F;
	Foes(G, G.EnemyCounts[0], G.LightBotClass, Freq); Foes(G, G.MediumEnemyCounts[0], G.MediumBotClass, Freq); Foes(G, G.HeavyEnemyCounts[0], G.HeavyBotClass, Freq);
	G.EnemyCounts[0] = 0; G.MediumEnemyCounts[0] = 0; G.HeavyEnemyCounts[0] = 0;
}

function Foes(TDTangoHuntGame G, int N, class<Pawn> Kind, int Freq)
{
	local TDXBrain B;
	local int i;

	G.DefaultBotClass = Kind; G.bRandomStarts = true;
	for (i = 0; i < N; i++)
	{
		B = Spawn(class'TDXBrain'); B.Menu = self;
		G.SetTeam(B, G.Teams[1], false);
		G.RestartPlayer(B);
		Fence(B);
		if (TDPawn(B.Pawn) != none) TDPawn(B.Pawn).ApplyLoadout(G.GetLoadout(Freq * FRand()));
	}
	G.bRandomStarts = false;
}

/** Tells an enemy which rectangle it never leaves. That belongs to the spot where it starts, Enemy_n. */
function Fence(TDXBrain B)
{
	local TDTeamPlayerStart S, Best;
	local int i;
	local float D;

	if (Areas.Length == 0 || B.Pawn == none) return;
	foreach WorldInfo.AllNavigationPoints(class'TDTeamPlayerStart', S)
		if (Best == none || VSizeSq(S.Location - B.Pawn.Location) < D) { Best = S; D = VSizeSq(S.Location - B.Pawn.Location); }
	if (Best == none) return;
	for (i = 0; i < Areas.Length; i++)
		if (("Enemy_" $ Bit(Areas[i], 0)) ~= string(Best.Name)) { B.Stay(int(Bit(Areas[i], 1)), int(Bit(Areas[i], 2)), int(Bit(Areas[i], 3)), int(Bit(Areas[i], 4))); return; }
}

/** Missions make their enemies through the map's logic, parts of which may be loaded later. */
function Factories()
{
	local array<SequenceObject> Found;
	local ActorFactoryAI F;
	local int i;

	if (WorldInfo.GetGameSequence() == none) return;
	WorldInfo.GetGameSequence().FindSeqObjectsByClass(class'SeqAct_ActorFactory', true, Found);
	for (i = 0; i < Found.Length; i++)
	{
		F = ActorFactoryAI(SeqAct_ActorFactory(Found[i]).Factory);
		if (F == none) continue;
		if (F.ControllerClass == class'TakedownAI_Cover') F.ControllerClass = class'TDXBrain';
		else if (F.ControllerClass == class'TakedownAI_Cover_Sniper') F.ControllerClass = class'TDXSniper';
		else if (F.ControllerClass == class'TakedownAI_Cover_Pirate') F.ControllerClass = class'TDXPirate';
	}
}

/** Draws the objectives that take part in this match, and removes the others. */
function Draw()
{
	local array<string> Kinds, Two, Which;
	local array<SequenceObject> Found;
	local int i, k, Less;
	local Actor A;

	Out.Length = 0;
	ParseStringIntoArray(Picks, Kinds, ";", true);
	for (i = 0; i < Kinds.Length; i++)
	{
		ParseStringIntoArray(Kinds[i], Two, ":", true); if (Two.Length < 2) continue;
		ParseStringIntoArray(Two[1], Which, ",", true);
		while (Which.Length > int(Two[0])) { k = Rand(Which.Length); Out.AddItem(int(Which[k])); Which.Remove(k, 1); if (InStr(Two[0], "z") < 0) Less++; }
	}
	if (Out.Length == 0) return;
	WorldInfo.GetGameSequence().FindSeqObjectsByClass(class'SeqVar_Int', true, Found);
	for (i = 0; i < Found.Length; i++) if (SeqVar_Int(Found[i]).VarName == 'TDXTotal') SeqVar_Int(Found[i]).IntValue -= Less;      // so many fewer to do
	Found.Length = 0;
	WorldInfo.GetGameSequence().FindSeqObjectsByClass(class'SeqVar_Object', true, Found);
	for (i = 0; i < Found.Length; i++)                          // the map's logic must not bring them back, like the arrow of a zone
	{
		A = Actor(SeqVar_Object(Found[i]).GetObjectValue());
		if (A != none && IsOut(A, false)) SeqVar_Object(Found[i]).SetObjectValue(none);
	}
	Quiet(class'SeqEvent_Touch', true);
	Quiet(class'TDSeqEvent_ObjectiveCaptured', true); Quiet(class'SeqEvent_TakeDamage', true); Quiet(class'SeqEvent_LevelLoaded', true);
	Clear(false);
	for (i = 0; i < Out.Length; i++) LogInternal("TDXMenu: objective" @ Out[i] @ "is not in this match");
	k = 0; foreach AllActors(class'Actor', A) if (IsOut(A, false)) k++;
	LogInternal("TDXMenu: picks" @ Picks $ "," @ Out.Length @ "left out with" @ k @ "parts," @ Less @ "fewer to do");
}

/** On a guest's PC: the host's word that a thing is gone hides it, but may leave it solid. */
simulated function Soften()
{
	local InterpActor I;

	foreach AllActors(class'InterpActor', I)
		if (I.bHidden && I.bCollideActors && (Left(string(I.Name), 4) == "Goal" || Left(string(I.Name), 6) == "Break_")) I.SetCollisionType(COLLIDE_NoCollision);
}

/** Is this a part of an objective that is not in the match? Names: Goal_2, GoalOn_2_0, GoalOff_2_0, GoalFix_2_0, GoalArrow_2 */
function bool IsOut(Actor A, bool bAll)
{
	local array<string> P;

	ParseStringIntoArray(string(A.Name), P, "_", true);
	if (P.Length < 2 || Left(P[0], 4) != "Goal") return false;
	return bAll || Out.Find(int(P[1])) >= 0;
}

/** Takes objectives out of the map: their models, arrows and the spots where they are used. */
function Clear(bool bAll)
{
	local LensFlareSource F;
	local InterpActor I;

	foreach AllActors(class'LensFlareSource', F) if (IsOut(F, bAll)) F.SetHidden(true);
	foreach AllActors(class'InterpActor', I) if (IsOut(I, bAll))
	{
		I.SetHidden(true); I.SetCollisionType(COLLIDE_NoCollision);
		I.ForceNetRelevant(); I.bForceNetUpdate = true;          // or the other players would not hear of it
	}
	KeepOut();
}

/** The game's bomb mode makes every bomb usable when the match starts: undo that for those that don't take part. */
function KeepOut()
{
	local TDObj_Bomb B;

	foreach AllActors(class'TDObj_Bomb', B) if (B.bIsActive && IsOut(B, TDBombDisarmGame(WorldInfo.Game) == none)) B.Deactivate();
}

/** Switches off the events that belong to the objectives (tools/goals.py numbers them from 5000, those of objective n 8000 + n).
 *  bOnlyOut: only for the ones that are not in the match. Higher numbers belong to other things. */
function Quiet(class<SequenceObject> Kind, optional bool bOnlyOut)
{
	local array<SequenceObject> Found;
	local int i, N;
	local string S;

	WorldInfo.GetGameSequence().FindSeqObjectsByClass(Kind, true, Found);
	for (i = 0; i < Found.Length; i++)
	{
		S = string(Found[i].Name);
		N = int(Mid(S, InStr(S, "_", true) + 1));
		if (N >= 5000 && N < 15000 && (!bOnlyOut || Out.Find(N - 8000) >= 0)) SequenceEvent(Found[i]).bEnabled = false;
	}
}

simulated static function string Part(string S, int N)
{
	local array<string> P;
	ParseStringIntoArray(S, P, ";", false);
	return N < P.Length ? P[N] : "";
}

simulated static function string Bit(string S, int N)
{
	local array<string> P;
	ParseStringIntoArray(S, P, ",", false);
	return N < P.Length ? P[N] : "";
}

simulated static function string ModeName(string M)
{
	switch (M)
	{
		case "O": return "Objectives";
		case "B": return "Bomb Disarm";
		case "M": return "Mission";
		case "D": return "Team Deathmatch";
		case "L": return "Last Man Standing";
		case "A": return "Attack and Defend";
	}
	return "Tango Hunt";
}

/** Players against each other: needs at least two. */
simulated static function bool IsVersus(string M)
{
	return M == "D" || M == "L" || M == "A";
}

/** Two entrances to choose from? Checked in the files of the game: all its maps have them where a team attacks. */
simulated function bool Entrances(string Entry, string Mode)
{
	if (Mode == "D" || Mode == "L") return false;
	return Left(Entry, 1) == "*" || int(Part(Entry, 4)) > 1;
}

/**
 * Where a player starts: a free spot of the entrance they chose, otherwise any free spot for players. The game itself takes the spots of the other
 * entrance and those of the enemies for equally good when the chosen entrance is full. None: let the game decide.
 */
function NavigationPoint StartFor(Controller C)
{
	local TDPlayerStart S, Other;
	local name Tag;

	if (TDSinglePlayerGame(WorldInfo.Game) == none) return none;
	if (TDPlayerController(C) != none) Tag = TDPlayerController(C).CurrentInsertionPoint;
	else if (TakedownAI_Cover_PlayerTeam(C) != none) Tag = TakedownAI_Cover_PlayerTeam(C).CurrentInsertionPoint;
	else return none;
	foreach WorldInfo.AllNavigationPoints(class'TDPlayerStart', S)
	{
		if (!S.bEnabled || (S.InsertionTag != 'InsertionA' && S.InsertionTag != 'InsertionB') || !IsFree(S)) continue;
		if (S.InsertionTag == Tag) return S;
		if (Other == none) Other = S;
	}
	return Other;
}

function bool IsFree(PlayerStart S)
{
	local Controller C;

	foreach WorldInfo.AllControllers(class'Controller', C)
		if (C.Pawn != none && Abs(S.Location.Z - C.Pawn.Location.Z) < S.CylinderComponent.CollisionHeight + C.Pawn.CylinderComponent.CollisionHeight
			&& VSize2D(S.Location - C.Pawn.Location) < S.CylinderComponent.CollisionRadius + C.Pawn.CylinderComponent.CollisionRadius) return false;
	return true;
}

simulated static function string FoesName(int N)
{
	if (N == 1) return "Few";
	if (N == 2) return "Many";
	return "Normal";
}

simulated function string Describe(string Pick)
{
	local string S;

	S = Title(Part(Pick, 0)) $ ", " $ ModeName(Part(Pick, 1));
	if (int(Part(Pick, 2)) != 0) S = S $ ", " $ Locs(FoesName(int(Part(Pick, 2)))) $ " enemies";
	return S;
}

/** Works out what there is to do in this match, and how much of it is done. Only on the host. */
function CountTodo()
{
	local array<string> Kinds, Two, Which;
	local int i, k, All, Done;
	local string S;
	local bool bWon;

	if (Goals == "" || TDBombDisarmGame(WorldInfo.Game) == none) return;
	bWon = TDGameReplicationInfo(WorldInfo.GRI) != none && TDGameReplicationInfo(WorldInfo.GRI).bMissionSuccess;
	ParseStringIntoArray(Goals, Kinds, ";", true);
	for (i = 0; i < Kinds.Length; i++)
	{
		ParseStringIntoArray(Kinds[i], Two, ":", true); Which.Length = 0; All = 0; Done = 0;
		if (Two.Length > 1) ParseStringIntoArray(Two[1], Which, ",", true);
		for (k = 0; k < Which.Length; k++) if (Out.Find(int(Which[k])) < 0) { All++; if (IsDone(int(Which[k]))) Done++; }
		if (Two[0] == "Kill") { All = 1; if (NoFoes()) Done = 1; }
		if (bWon) Done = All;
		if (All > 0) S = S $ (S == "" ? "" : "/") $ Two[0] $ "," $ Done $ "," $ All;
	}
	if (S != Todo) LogInternal("TDXMenu: to do" @ S);
	Todo = S;
}

function bool IsDone(int N)
{
	local TDObj_Bomb B;
	local InterpActor I;

	foreach AllActors(class'TDObj_Bomb', B) if (string(B.Name) == ("Goal_" $ N)) return B.bCaptured;
	foreach AllActors(class'InterpActor', I) if (string(I.Name) == ("GoalOn_" $ N $ "_0")) return I.bHidden;      // a hard drive: shot to pieces
	return false;
}

/** Counts like the game's own logic (TDSeqAct_EnemiesAllDisabled). */
function bool NoFoes()
{
	local Controller C;

	foreach WorldInfo.AllControllers(class'Controller', C)
		if (C.GetTeamNum() != 0 && C.Pawn != none && C.Pawn.IsAliveAndWell() && !C.IsIncapacitated()) { bFoes = true; return false; }
	return bFoes;
}

/** The same as sentences for the screen. False: nothing special to do here, the game's own text is right. */
simulated function bool Tasks(out array<string> Texts, out array<int> Done)
{
	local array<string> L;
	local string S;
	local int i, Did, All;

	if (WorldInfo.NetMode != NM_Client) CountTodo();
	if (Todo == "") return false;
	ParseStringIntoArray(Todo, L, "/", true);
	for (i = 0; i < L.Length; i++)
	{
		Did = int(Bit(L[i], 1)); All = int(Bit(L[i], 2)); S = Task(Bit(L[i], 0), All);
		if (All > 1 && Bit(L[i], 0) != "Extract") S = S $ " (" $ Did $ " of " $ All $ ")";
		Texts.AddItem(S); Done.AddItem(Did >= All ? 1 : 0);
	}
	return true;
}

simulated static function string Task(string Kind, int N)
{
	local bool b;

	b = N > 1;
	switch (Kind)
	{
		case "Bomb": return b ? "Disarm" @ N @ "bombs" : "Disarm the bomb";
		case "Server": return b ? "Hack" @ N @ "servers" : "Hack the server";
		case "Disk": return b ? "Shoot" @ N @ "hard drives" : "Shoot the hard drive";
		case "Panel": return b ? "Disable" @ N @ "control panels" : "Disable the control panel";
		case "Satellite": return b ? "Take" @ N @ "satellites offline" : "Take the satellite offline";
		case "Case": return b ? "Take" @ N @ "briefcases" : "Take the briefcase";
		case "Papers": return b ? "Take" @ N @ "folders of documents" : "Take the documents";
		case "Hostage": return b ? "Free" @ N @ "hostages" : "Free the hostage";
		case "Kill": return "Eliminate all enemies";
		case "Extract": return b ? "Then go to one of the" @ N @ "extraction zones" : "Then go to the extraction zone";
	}
	return Kind;
}

/** "tdx now|next <choice>" or "tdx stop" from a player */
function Choose(string S, PlayerController From)
{
	local int i;
	local string Pick, Who, Mode;

	if (WorldInfo.NetMode != NM_Standalone) Who = From.PlayerReplicationInfo.PlayerName $ ": ";
	if (S == "stop")
	{
		if (Going == "" && Next == "") return;
		Going = ""; Next = ""; Say(Who $ "stay on this map");
		return;
	}
	Pick = Mid(S, InStr(S, " ") + 1);
	i = Find(Part(Pick, 0));
	if (i < 0) return;                                          // only maps from the list
	Mode = Part(Pick, 1); if (Mode == "" || InStr(Part(List[i], 1), Mode) < 0) Mode = Left(Part(List[i], 1), 1);
	Pick = Part(List[i], 0) $ ";" $ Mode $ ";" $ Clamp(int(Part(Pick, 2)), 0, 2) $ ";" $ Clamp(int(Part(Pick, 3)), 0, 240) $ ";" $ (WorldInfo.NetMode == NM_Standalone ? int(Part(Pick, 4)) : 1);
	if (Left(S, 3) == "now" || bEnded)
	{
		Going = Pick; Next = ""; Seconds = WorldInfo.NetMode == NM_Standalone ? 1 : 5;
		Say(Who $ "now changing to " $ Describe(Pick));
	}
	else
	{
		Next = Pick; Going = "";
		Say(Who $ "after this round: " $ Describe(Pick));
	}
}

function Say(string S)
{
	Notice = S $ "#" $ int(WorldInfo.TimeSeconds * 10);        // the number makes every message a new one
	Publish();
	if (UI != none) UI.Tell(Notice);
}

/** Tells all players: what is played, what comes next, the last message, and a part of the list of maps. */
function Publish()
{
	local TDGameReplicationInfo G;
	local string S;
	local int i;

	G = TDGameReplicationInfo(WorldInfo.GRI);
	if (G == none || WorldInfo.NetMode == NM_Standalone) return;
	S = Current $ (Todo == "" ? "" : ";" $ Todo) $ "|" $ Next $ "|" $ Repl(Notice, "|", "/") $ "|" $ Count $ "|" $ First;
	for (i = First; i < Min(Count, First + PAGE); i++) S = S $ "|" $ Part(List[i], 0) $ ";" $ Part(List[i], 1) $ ";" $ Part(List[i], 2) $ (int(Part(List[i], 4)) > 1 ? ";;2" : "");
	if (G.sMapVariant != S) { G.sMapVariant = S; G.bForceNetUpdate = true; }
}

/** The other end, on a player's PC */
simulated function Listen()
{
	local TDGameReplicationInfo G;
	local array<string> P;
	local int i;

	G = TDGameReplicationInfo(WorldInfo.GRI);
	if (G == none || G.sMapVariant == Heard) return;
	Heard = G.sMapVariant;
	ParseStringIntoArray(Heard, P, "|", false);
	if (P.Length < 5) return;
	if (!bGuest) { bGuest = true; for (i = 0; i < SLOTS; i++) List[i] = ""; }      // from now on the host's list
	Current = P[0]; Todo = Part(P[0], 5); Next = P[1]; Count = Min(int(P[3]), SLOTS);
	for (i = 5; i < P.Length; i++) if (int(P[4]) + i - 5 < SLOTS) List[int(P[4]) + i - 5] = P[i];
	if (P[2] != Notice) { Notice = P[2]; if (UI != none) UI.Tell(Notice); }
}

/** Once a second on the server */
function Watch()
{
	if (Count > PAGE) { First += PAGE; if (First >= Count) First = 0; }
	CountTodo();
	if (TDMissionGame(WorldInfo.Game) != none) Factories();
	Publish();                                                  // also for the first time, if the game wasn't ready before
	if (WorldInfo.Game.bGameEnded && !bEnded)
	{
		bEnded = true;
		WorldInfo.Game.ClearTimer('ReturnToLobbyIfInMP'); WorldInfo.Game.ClearTimer('ReturnToLobbyOrNextMap');       // the game would leave after 5 seconds: too short to choose
		if (Next != "") { Going = Next; Seconds = 6; Say("Next: " $ Describe(Next)); }
		else if (WorldInfo.NetMode != NM_Standalone) { Going = Current; Seconds = 25; Say("Same map again in 25 seconds. F2: choose another one"); }
		else Say("F2: choose the next map");
	}
	if (Going == "" || Seconds-- > 0) return;
	SetTimer(0, false, nameof(Watch));
	if (WorldInfo.NetMode == NM_Standalone) GetALocalPlayerController().ConsoleCommand("open" @ Address(Going));
	else WorldInfo.ServerTravel(Address(Going));
}

simulated static function string Address(string Pick)
{
	local string S, Mode;

	S = Part(Pick, 0); S = Left(S, 1) == "*" ? Mid(S, 1) : "TDX_" $ S;
	Mode = Part(Pick, 1);
	switch (Mode)
	{
		case "O": S = S $ "?Game=TakedownGame.TDBombDisarmGame?BombsDifficulty=99"; break;
		case "B": S = S $ "?Game=TakedownGame.TDBombDisarmGame?BombsDifficulty=3"; break;
		case "M": S = S $ "?Game=TakedownGame.TDMissionGame"; break;
		case "D": S = S $ "?Game=TakedownGame.TDTeamDeathmatchGame"; break;
		case "L": S = S $ "?Game=TakedownGame.TDLastManStanding"; break;
		case "A": S = S $ "?Game=TakedownGame.TDAttackAndDefendGame"; break;
		default: S = S $ "?Game=TakedownGame.TDTangoHuntGame";
	}
	S = S $ "?Difficulty=0?Foes=" $ int(Part(Pick, 2)) $ "?Mins=" $ int(Part(Pick, 3)) $ "?Mutator=TDXMenu.TDXMutator";
	if (int(Part(Pick, 4)) != 0 || IsVersus(Mode)) S = S $ "?Listen=1?bIsLanMatch=1";      // the second one: no check of the players through Steam, which can fail over a VPN
	return S;
}

/** On every player's own PC: connects this to the menu on the screen, which stays from map to map. */
simulated function FindPlayer()
{
	local PlayerController PC;
	local LocalPlayer LP;

	if (WorldInfo.NetMode == NM_Client) { Listen(); Soften(); }
	PC = GetALocalPlayerController();
	if (PC == none) return;
	LP = LocalPlayer(PC.Player);
	if (LP == none || LP.ViewportClient == none) return;
	if (TDHUD(PC.myHUD) != none) TDHUD(PC.myHUD).TDPauseClass = class'TDXPause';
	if (PC.myHUD != none)                                       // the game only draws for things on this list
	{
		PC.myHUD.bShowOverlays = true;
		PC.myHUD.AddPostRenderedActor(self);
	}
	if (UI != none) return;                                     // goes on, in case the game makes a new screen
	UI = class'TDXScreen'.static.Find(LP.ViewportClient);
	if (UI == none)
	{
		UI = new(LP.ViewportClient) class'TDXMenuUI';
		LP.ViewportClient.InsertInteraction(UI);
	}
	UI.Attach(self, PC, LP.ViewportClient);
	LogInternal("TDXMenu: ready," @ Count @ "maps," @ MapName());
}

simulated event PostRenderFor(PlayerController PC, Canvas C, vector CameraPosition, vector CameraDir)
{
	if (UI != none) UI.Draw(C);
}

defaultproperties
{
	bPostRenderIfNotVisible=true
	MapSee=-1
	MapShots=-1
	MapSteps=-1
	MapCalls=-1
	ShotReach=-1
	StepReach=-1
	SightReach=-1
	CallReach=-1
	bNoDelete=true
	RemoteRole=ROLE_SimulatedProxy          // or it would do nothing on the players' PCs; the host switches it off for itself
	bOnlyRelevantToOwner=true
	Modes="T"
	Stock(0)="*TD052_Killhouse_TH;T;Killhouse"
	Stock(1)="*TD05_Killhouse_AttDef;TBDLA;Killhouse Breach"
	Stock(2)="*TD00_Biolab;TBMDLA;Biolab"
	Stock(3)="*TD01_Facility;TBMA;Facility"
	Stock(4)="*TD02_RadarBase;TBMDLA;Radar Base"
	Stock(5)="*TD10_RadarRelight;TBDLA;Radar Storm"
	Stock(6)="*TD03_CargoShip;TBMDA;Cargo Ship"
	Stock(7)="*TD13_CargoShipRelight;TBDA;Cargo Day"
	Stock(8)="*TD04_HQ;TBMDLA;HQ"
	Stock(9)="*TD12_HQRelight;TBDLA;Night HQ"
	Stock(10)="*TD08_Hold;TBDLA;Hold"
	Stock(11)="*TD05PvP_KillHouse;DL;Killhouse Small"
	Stock(12)="*TD05_KillHouse_bases;DL;Killhouse Bases"
}
