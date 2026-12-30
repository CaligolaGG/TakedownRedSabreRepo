/** Where players start, with the entrance they chose, and the line in the F2 menu. Run by entr.sh. */
class TDXEntr extends Mutator;
var TDXMenu M; var int Bad;
function PostBeginPlay() { Super.PostBeginPlay(); SetTimer(1.5, false, nameof(Go)); }
function Is(string What, string Got, string Want) { if (Got != Want) Bad++; LogInternal("TDXT" @ (Got == Want ? "ok " : "WRONG") @ What $ ":" @ Got $ (Got == Want ? "" : "   wanted" @ Want)); }
function string Tags(int N, name Want)          // N players choose this entrance one after the other: where do they stand?
{
	local PlayerController PC; local string E, S; local UniqueNetId Id; local NavigationPoint P; local TDPawn B; local int i; local array<Pawn> Mine;
	for (i = 0; i < N; i++)
	{
		PC = WorldInfo.Game.Login("", "?Name=Tester" $ i $ "?Team=0", Id, E); TDGame(WorldInfo.Game).SetTeam(PC, TDGame(WorldInfo.Game).Teams[0], false);
		TDPlayerController(PC).CurrentInsertionPoint = Want; P = WorldInfo.Game.FindPlayerStart(PC, 0);
		S = S $ (TDPlayerStart(P) == none ? "?" : Right(string(TDPlayerStart(P).InsertionTag), 1));
		B = Spawn(class'TDPawn_Medium',,, P.Location, P.Rotation,, true); PC.Possess(B, false); Mine.AddItem(B);
	}
	for (i = 0; i < Mine.Length; i++) { PC = PlayerController(Mine[i].Controller); PC.UnPossess(); Mine[i].Destroy(); PC.Destroy(); }
	return S;
}
function string Line(string Entry, string Mode)
{
	local TDXMenuUI U; local int i; local PlayerController PC; local string E; local UniqueNetId Id;
	foreach WorldInfo.AllControllers(class'PlayerController', PC) break; if (PC == none) PC = WorldInfo.Game.Login("", "?Name=Menu?Team=0", Id, E);
	U = new(new(class'Engine'.static.GetEngine()) class'TDGameViewportClient') class'TDXMenuUI'; U.Menu = M; U.PC = PC; U.View = GameViewportClient(U.Outer);
	E = M.List[0]; M.List[0] = Entry; U.MapAt = 0; U.Mode = Mode; U.Build(); M.List[0] = E; E = "none";
	for (i = 0; i < U.Lines.Length; i++) if (U.Lines[i].Id == "entrance") E = U.Lines[i].Value $ "/" $ U.Lines[i].bChange;
	return E;
}
function Go()
{
	local TDPlayerStart S; local int A, B;
	foreach AllActors(class'TDXMenu', M) break;
	foreach AllActors(class'TDPlayerStart', S) if (S.InsertionTag == 'InsertionA') A++; else B++;
	LogInternal("TDXT starts" @ A @ B);
	Is("two choose A", Tags(2, 'InsertionA'), "AA"); Is("two choose B", Tags(2, 'InsertionB'), "BB");
	Is("map with two", Line("X;OT;X;;2", "T"), "A/True"); Is("older map", Line("X;OT;X", "O"), "picked by the game/False"); Is("old map with counts", Line("X;T;X;5,2,1", "T"), "picked by the game/False");
	Is("the game's own", Line("*TD04_HQ;TBMDLA;HQ", "M"), "A/True"); Is("its deathmatch", Line("*TD04_HQ;TBMDLA;HQ", "D"), "none"); Is("last man", Line("*TD04_HQ;TBMDLA;HQ", "L"), "none");
	// one spot of B left: the second player must not land among the enemies
	A = 0; foreach AllActors(class'TDPlayerStart', S) if (S.InsertionTag == 'InsertionB' && A++ > 0) S.bEnabled = false;
	Is("B is full after one", Tags(3, 'InsertionB'), "BAA");
	LogInternal("TDXT wrong:" @ Bad); ConsoleCommand("exit");
}
