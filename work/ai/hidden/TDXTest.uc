class TDXTest extends Mutator;
var TDPawn Src; var TDXMenu M; var array<TakedownAI_Cover> Ear; var bool bDis; var int Lim, Shoot, Shots; var array<vector> At;
function InitMutator(string S, out string E) { Super.InitMutator(S, E); Lim = class'GameInfo'.static.GetIntOption(S, "Lim", 0); Shoot = class'GameInfo'.static.GetIntOption(S, "Shoot", 0); }
function PostBeginPlay() { Super.PostBeginPlay(); SetTimer(1.5, false, nameof(Go)); }
function Go()
{
	local TakedownAI_Cover A; local int Own, W; local TakedownAI_Cover_PlayerTeam T;
	foreach AllActors(class'TDXMenu', M) break;
	M.ShotReach = Lim; M.StepReach = Lim;
	WorldInfo.Game.StartMatch();
	foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A) { if (A.Pawn == none) continue; Ear.AddItem(A); At.AddItem(A.Pawn.Location); if (TDXBrain(A) != none) Own++; if (A.Pawn.Weapon != none || A.Pawn.InvManager.InventoryChain != none) W++; }
	LogInternal("TDXT" @ WorldInfo.Game.Class @ "limit" @ Lim @ "enemies" @ Ear.Length @ "ours" @ Own @ "armed" @ W);
	if (Shoot == 4) { Shoot = 2; foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A) A.fNextMergeSquadsTime = 100000; }
	if (Shoot == 5) { Shoot = 2; bDis = true; }
	if (Shoot == 0) { SetTimer(8, false, nameof(Late)); return; }
	Src = Spawn(class'TDPawn_Medium',,,vect(1840,-1634,95),,,true); T = Spawn(class'TakedownAI_Cover_PlayerTeam'); TDGame(WorldInfo.Game).SetTeam(T, TDGame(WorldInfo.Game).Teams[0], false);
	T.Possess(Src, false); Src.ApplyLoadout(TDTangoHuntGame(WorldInfo.Game).GetLoadout(0)); T.bPerceptionEnabled = false; T.GotoState('Nothing'); Src.SetRotation(rot(-12000,0,0));
	if (Shoot == 3) { Src.SetPhysics(PHYS_None); Src.SetCollision(false,false); Src.bCollideWorld = false; Src.SetLocation(vect(1500,600,-160)); } SetTimer(1, true, nameof(Fire));
}
function Fire()
{
	local int i;
	if (bDis) for (i = 0; i < Ear.Length; i++) if (Ear[i].Pawn != none) Ear[i].Pawn.InvManager.DiscardInventory();
	Src.Health = 100000; Src.SetPhysics(PHYS_None); if (Shoot == 3) { Src.Velocity = vect(0,0,0); Src.SetLocation(vect(1500,600,-160)); }
	Tell(); if (++Shots > 2 && Shots < 6 && Shoot != 2) { Src.Weapon.MakeNoise(1.0); Src.MakeNoise(0.45); }
	if (Shots == 7) Late();
}
function Tell()
{
	local int i, d, q, v; local array<TDSquad> Q2; local string W;
	for (i = 0; i < Ear.Length; i++) if (Ear[i] != none && Ear[i].Pawn != none) { if (Ear[i].Enemy != none) { d++; if (d < 7) W = W @ int(At[i].X) $ "," $ int(At[i].Y) $ "," $ int(At[i].Z) $ (Ear[i].IsEnemyVisible(Src) ? "S" : "-"); } if (Ear[i].IsEnemyVisible(Src)) v++; if (Ear[i].Squad != none && Q2.Find(Ear[i].Squad) < 0) Q2.AddItem(Ear[i].Squad); }
	LogInternal("TDXT" @ Shots $ "s target" @ d @ "sees" @ v @ "src" @ Src.Location @ Src.Weapon @ "heard" @ H() @ "squads" @ Q2.Length @ "|" @ W);
}
function Kinds()
{
	local AIController A; local array<string> K; local array<int> N; local int i;
	foreach WorldInfo.AllControllers(class'AIController', A) { i = K.Find(string(A.Class)); if (i < 0) { K.AddItem(string(A.Class)); N.AddItem(1); } else N[i]++; }
	for (i = 0; i < K.Length; i++) LogInternal("TDXT kind" @ K[i] @ N[i]);
}
function int H() { local int i, n; for (i = 0; i < Ear.Length; i++) if (Ear[i] != none && Ear[i].fLastHeardTime > 0) n++; return n; }
function Late()
{
	local int i, c, d, p, h, y;
	for (i = 0; i < Ear.Length; i++) if (Ear[i] != none && Ear[i].Pawn != none) { if (VSize(Ear[i].Pawn.Location - At[i]) > 80) c++; if (Ear[i].Enemy != none) d++; if (Ear[i].FindCommandOfClass(class'TDAICmd_Patrol') != none) p++; if (Ear[i].fLastHeardTime > 0) h++; if (Ear[i].IsAlert()) y++; }
	Kinds();
	LogInternal("TDXT after 8 s: heard" @ h @ "alert" @ y @ "with a target" @ d @ "moved" @ c @ "on patrol" @ p @ "ended" @ WorldInfo.Game.bGameEnded); ConsoleCommand("exit");
}
