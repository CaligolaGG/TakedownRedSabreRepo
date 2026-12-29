/** Watches what the enemies know, in the real game with a real player who stands still: who has a target, when, why, and what is in the way. */
class TDXWatch extends Mutator;
var array<TakedownAI_Cover> Ear; var array<int> Known; var int N, Secs, Where, Face, Mind; var Pawn Me; var int Gone, Hurt; var vector Away; var int Lims[4]; var vector Pos, Step; var bool bPos; var array<vector> At; var int Pen; var array<float> Far; var bool bMapLims;
/** On the hidden server (?Fake=seconds) nobody joins: makes a real player's controller itself. */
function InitMutator(string S, out string E) { Super.InitMutator(S, E); Secs = class'GameInfo'.static.GetIntOption(S, "Fake", 0); Where = class'GameInfo'.static.GetIntOption(S, "At", 1); if (class'GameInfo'.static.HasOption(S, "X")) { bPos = true; Pos.X = GetF(S, "X"); Pos.Y = GetF(S, "Y"); Pos.Z = GetF(S, "Z"); }
	Face = class'GameInfo'.static.GetIntOption(S, "Face", 0);
	Lims[0] = Num(S, "See"); Lims[1] = Num(S, "Shots"); Lims[2] = Num(S, "Steps"); Lims[3] = Num(S, "Calls");
	Gone = class'GameInfo'.static.GetIntOption(S, "Gone", 0); Hurt = class'GameInfo'.static.GetIntOption(S, "Hurt", 0);
	Pen = class'GameInfo'.static.GetIntOption(S, "Pen", 0); bMapLims = class'GameInfo'.static.HasOption(S, "MapLims");
	Mind = class'GameInfo'.static.GetIntOption(S, "Mind", 0);
	Step.X = GetF(S, "VX"); Step.Y = GetF(S, "VY"); if (Secs > 0) SetTimer(1.5, false, nameof(Fake)); }
function int Num(string S, string K) { return class'GameInfo'.static.HasOption(S, K) ? int(class'GameInfo'.static.ParseOption(S, K)) : -1; }
function float GetF(string S, string K) { return float(class'GameInfo'.static.ParseOption(S, K)); }
/** ?Pen=300: every enemy has to stay within 300 of its spot, as if drawn in the map maker */
function Pens(TDXMenu M)
{
	local TDTeamPlayerStart S; local string N;
	foreach AllActors(class'TDTeamPlayerStart', S) { N = string(S.Name); if (Left(N, 6) == "Enemy_") M.Areas.AddItem(Mid(N, 6) $ "," $ int(S.Location.X) $ "," $ int(S.Location.Y) $ "," $ Pen $ "," $ Pen); }
}
function Fake()
{
	local TDXMenu M; local PlayerController PC; local string E; local UniqueNetId Id; local TDPlayerStart P; local TDPawn B; local TakedownAI_Cover A; local TakedownAI_Cover_PlayerTeam O;
	foreach AllActors(class'TDXMenu', M) break; LogInternal("TDXT map says" @ M.SightReach @ M.ShotReach @ M.StepReach @ M.CallReach @ "areas" @ M.Areas.Length); if (Pen > 0) Pens(M); if (!bMapLims) { M.SightReach = Lims[0]; M.ShotReach = Lims[1]; M.StepReach = Lims[2]; M.CallReach = Lims[3]; }
	PC = WorldInfo.Game.Login("", "?Name=Tester?Team=0", Id, E); LogInternal("TDXT player" @ PC @ E);
	if (PC == none) return;
	TDGame(WorldInfo.Game).SetTeam(PC, TDGame(WorldInfo.Game).Teams[0], false);
	WorldInfo.Game.StartMatch(); TDPlayerReplicationInfo(PC.PlayerReplicationInfo).bHasPlayed = false; if (PC.Pawn == none) WorldInfo.Game.RestartPlayer(PC);
	if (PC.Pawn == none) { foreach AllActors(class'TDPlayerStart', P) if (Where < 0 || string(P.Name) == ("StartA_" $ Where)) break; B = Spawn(class'TDPawn_Medium',,, bPos ? Pos : P.Location, P.Rotation,, true); PC.Possess(B, false); }
	if (Face > 0) foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A)        // right in front of somebody's eyes: they must notice, or this test is worth nothing
		if (A.Pawn != none && FastTrace(A.Pawn.Location + Face * vector(A.Pawn.Rotation), A.Pawn.Location) && PC.Pawn.SetLocation(A.Pawn.Location + Face * vector(A.Pawn.Rotation))) { LogInternal("TDXT in front of" @ A.Name @ A.Pawn.Location); break; }
	Me = PC.Pawn; if (Mind > 0)
	{
		PC.UnPossess(); O = Spawn(class'TakedownAI_Cover_PlayerTeam'); TDGame(WorldInfo.Game).SetTeam(O, TDGame(WorldInfo.Game).Teams[0], false);
		O.Possess(Me, false); O.bPerceptionEnabled = false; O.GotoState('Nothing'); Me.SetPhysics(PHYS_None);
	}
	LogInternal("TDXT body" @ PC.Pawn @ PC.GetTeamNum()); SetTimer(Secs, false, nameof(End));
}
function End() { local int i, k; local string S; local float M; for (i = 0; i < Far.Length; i++) { S = S @ int(Far[i]); M = FMax(M, Far[i]); if (Far[i] > 100) k++; } LogInternal("TDXT went:" $ S); LogInternal("TDXT farthest" @ int(M) $ "," @ k @ "of" @ Far.Length @ "left their place"); ConsoleCommand("exit"); }
function PostBeginPlay() { Super.PostBeginPlay(); SetTimer(0.25, true, nameof(Look)); }
function Look()
{
	local TakedownAI_Cover A; local PlayerController P1; local Actor H; local vector L, M, F, T; local int i, d, v, y, c, b; local array<TDSquad> S; local string W;
	if (Secs == 0) { foreach WorldInfo.AllControllers(class'PlayerController', P1) break; if (P1 != none) Me = P1.Pawn; }
	if (Me == none) return;
	if (Secs > 0 && VSize(Step) > 0 && N > 8) { Me.SetLocation(Me.Location + Step * 0.25); }
	if (Gone > 0 && N == Gone * 4) { Me.SetLocation(vect(1840,-2298,80)); LogInternal("TDXT the player is gone"); }
	if (Hurt > 0 && N == Hurt * 4) { Ear[3].NotifyDamaged(Me, 5); LogInternal("TDXT hurt" @ Ear[3].Name); }
	N++; T = Me.Location + Me.EyeHeight * vect(0,0,1);
	if (Ear.Length == 0) { foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A) if (A.Pawn != none && A.Pawn != Me) { Ear.AddItem(A); Known.AddItem(0); At.AddItem(A.Pawn.Location); Far.AddItem(0); } LogInternal("TDXT" @ Ear.Length @ "enemies, player at" @ Me.Location @ Me.Class); }
	for (i = 0; i < Ear.Length; i++)
	{
		A = Ear[i]; if (A == none || A.Pawn == none) continue;
		Far[i] = FMax(Far[i], FMax(Abs(A.Pawn.Location.X - At[i].X), Abs(A.Pawn.Location.Y - At[i].Y)));
		F = A.Pawn.Location + A.Pawn.BaseEyeHeight * vect(0,0,1);
		if (A.Squad != none && S.Find(A.Squad) < 0) S.AddItem(A.Squad);
		b = (A.Enemy != none ? 1 : 0) + (A.IsEnemyVisible(Me) ? 2 : 0) + (A.fLastHeardTime > 0 ? 4 : 0) + (A.IsAlert() ? 8 : 0);
		if ((b & 1) > 0) d++; if ((b & 2) > 0) v++; if ((b & 8) > 0) y++; if (VSize(A.Pawn.Location - At[i]) > 100) c++;
		if (b != Known[i])
		{
			W = ""; foreach TraceActors(class'Actor', H, L, M, T, F) if (H.bBlockActors && Pawn(H) == none) W = W @ H.Name;
			LogInternal("TDXT" @ N * 0.25 $ "s" @ A.Name @ int(At[i].X) $ "," $ int(At[i].Y) $ "," $ int(At[i].Z) @ int(VSize(T - F)) @ "away:" @ ((b & 1) > 0 ? "TARGET" : "-") @ A.Enemy @ ((b & 2) > 0 ? "SEES" : "-") @ ((b & 4) > 0 ? "HEARD" @ A.LastHeardActor @ A.fLastNoiseLoudness : "-") @ ((b & 8) > 0 ? "ALERT" : "-") @ "squad" @ A.Squad.Name @ A.Squad.SquadMembers.Length @ "clear" @ FastTrace(T, F) @ "between:" $ W);
			Known[i] = b;
		}
	}
	if (N % 4 == 0) LogInternal("TDXT" @ N / 4 $ "s at" @ int(T.X) $ "," $ int(T.Y) $ "," $ int(T.Z) $ ": target" @ d @ "see" @ v @ "alert" @ y @ "moved" @ c @ "squads" @ S.Length);
}
