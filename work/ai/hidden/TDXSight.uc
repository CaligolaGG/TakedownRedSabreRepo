/** What the guards can see on a map: exact lines from every guard's eyes to the players' start, and how much of each kind of object stops a look. */
class TDXSight extends Mutator;
function PostBeginPlay() { Super.PostBeginPlay(); SetTimer(1.5, false, nameof(Go)); }
function string Named(Actor A)
{
	local StaticMeshComponent C;
	if (StaticMeshActor(A) != none) C = StaticMeshActor(A).StaticMeshComponent; else if (InterpActor(A) != none) C = InterpActor(A).StaticMeshComponent;
	else if (KActor(A) != none) C = KActor(A).StaticMeshComponent;
	if (C != none) return PathName(C.StaticMesh);
	if (FracturedStaticMeshActor(A) != none) return "glass" @ PathName(FracturedStaticMeshActor(A).FracturedStaticMeshComponent.StaticMesh);
	return string(A.Class);
}
function Go()
{
	local TakedownAI_Cover A; local TDPlayerStart P; local TDTeamPlayerStart E; local vector To, L, N; local Actor H; local int Clear, All, i; local array<string> K; local array<int> C; local string S, W, G; local Pawn P2;
	foreach AllActors(class'Pawn', P2) break; if (P2 == none) P2 = Spawn(class'TDPawn_Medium',,,,,, true);
	foreach AllActors(class'TDPlayerStart', P)
	{
		To = P.Location + vect(0,0,60); Clear = 0; All = 0; K.Length = 0; C.Length = 0; W = ""; G = "";
		foreach AllActors(class'TDTeamPlayerStart', E)
		{
			All++; H = Trace(L, N, To, E.Location + vect(0,0,60), true);
			if (class'TDXMenu'.static.ClearView(P2, E.Location + vect(0,0,60), To)) G = G @ int(E.Location.X) $ "," $ int(E.Location.Y) $ "," $ int(E.Location.Z) $ "(" $ int(VSize(To - E.Location)) $ ")";
			if (FastTrace(To, E.Location + vect(0,0,60))) { Clear++; W = W @ int(E.Location.X) $ "," $ int(E.Location.Y) $ "," $ int(E.Location.Z) $ "(" $ int(VSize(To - E.Location)) $ ")"; continue; }
			if (H == none) continue;
			S = Named(H); i = K.Find(S); if (i < 0) { K.AddItem(S); C.AddItem(1); } else C[i]++;
		}
		LogInternal("TDXT start" @ P.Name @ P.InsertionTag @ int(P.Location.X) $ "," $ int(P.Location.Y) $ "," $ int(P.Location.Z) @ "seen from" @ Clear @ "of" @ All @ "|" @ W); LogInternal("TDXT   also through glass:" @ G);
		for (i = 0; i < K.Length; i++) LogInternal("TDXT    stopped by" @ K[i] @ C[i]);
	}
	Kinds();
	WorldInfo.Game.StartMatch();
	foreach WorldInfo.AllControllers(class'TakedownAI_Cover', A) i++;
	LogInternal("TDXT minds" @ i);
	foreach AllActors(class'Actor', H) if (Pawn(H) != none) LogInternal("TDXT pawn" @ H.Class @ Pawn(H).Controller.Class @ Pawn(H).GetTeamNum() @ int(H.Location.X) $ "," $ int(H.Location.Y) $ "," $ int(H.Location.Z));
	SetTimer(3, false, nameof(End));
}
function End() { ConsoleCommand("exit"); }
/** 11 x 11 looks through the box of one object of each kind from two sides, and from above: how many are stopped by it */
function Kinds()
{
	local Actor A; local array<string> K; local array<int> Num; local array<Actor> One; local string S; local int i, n, x, y, d, Hit[3]; local box B; local vector C, E, F, T, L, M; local PrimitiveComponent P; local Actor H; local TraceHitInfo Info;
	foreach AllActors(class'Actor', A)
	{
		if (StaticMeshActor(A) == none && InterpActor(A) == none && KActor(A) == none && FracturedStaticMeshActor(A) == none) continue;
		S = Named(A); i = K.Find(S);
		if (i < 0) { K.AddItem(S); Num.AddItem(1); One.AddItem(A); } else Num[i]++;
	}
	for (i = 0; i < K.Length; i++)
	{
		A = One[i]; P = A.CollisionComponent; A.GetComponentsBoundingBox(B); C = (B.Min + B.Max) / 2; E = (B.Max - B.Min) / 2;
		for (d = 0; d < 3; d++)
		{
			Hit[d] = 0;
			for (x = -5; x <= 5; x++) for (y = -5; y <= 5; y++)
			{
				F = C; T = C;
				if (d == 0) { F.X -= E.X + 5; T.X += E.X + 5; F.Y += E.Y * x / 5.5; F.Z += E.Z * y / 5.5; T.Y = F.Y; T.Z = F.Z; }
				else if (d == 1) { F.Y -= E.Y + 5; T.Y += E.Y + 5; F.X += E.X * x / 5.5; F.Z += E.Z * y / 5.5; T.X = F.X; T.Z = F.Z; }
				else { F.Z += E.Z + 5; T.Z -= E.Z + 5; F.X += E.X * x / 5.5; F.Y += E.Y * y / 5.5; T.X = F.X; T.Y = F.Y; }
				foreach TraceActors(class'Actor', H, L, M, T, F, vect(0,0,0), Info) if (H == A) { Hit[d]++; break; }
			}
		}
		n = 0; if (P != none) n = (P.CollideActors ? 1 : 0) + (P.BlockActors ? 2 : 0) + (P.BlockZeroExtent ? 4 : 0);
		LogInternal("TDXT kind" @ Num[i] @ Hit[0] * 100 / 121 @ Hit[1] * 100 / 121 @ Hit[2] * 100 / 121 @ "flags" @ n @ A.bCollideActors @ A.bWorldGeometry @ A.bHidden @ int(E.X * 2) $ "x" $ int(E.Y * 2) $ "x" $ int(E.Z * 2) @ K[i]);
	}
}
