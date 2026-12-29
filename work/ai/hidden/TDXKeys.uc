/** Presses keys in our menu without a screen, and shoots at a player with and without immortality. */
class TDXKeys extends Mutator;
var TDXMenuUI U; var TDXMenu M; var int Bad;
function PostBeginPlay() { Super.PostBeginPlay(); SetTimer(1.5, false, nameof(Go)); }
function K(name N) { U.Key(0, N, IE_Pressed, 1); U.Key(0, N, IE_Released, 0); }
function Is(string What, string Got, string Want) { if (Got != Want) Bad++; LogInternal("TDXT" @ (Got == Want ? "ok " : "WRONG") @ What $ ":" @ Got $ (Got == Want ? "" : "   wanted" @ Want)); }
function string All() { return M.SightReach $ "," $ M.ShotReach $ "," $ M.StepReach $ "," $ M.CallReach; }
function string Value(string Id) { local int i; U.Build(); for (i = 0; i < U.Lines.Length; i++) if (U.Lines[i].Id == Id) return U.Lines[i].Value; return "?"; }
function RowOf(string Id) { local int i; U.Build(); for (i = 0; i < U.Lines.Length; i++) if (U.Lines[i].Id == Id) U.Row = i; }
function Go()
{
	local PlayerController PC; local string E; local UniqueNetId Id; local TDPawn B, F; local TDPlayerStart P; local int i, Died; local TDXBrain A; local TraceHitInfo H; local TDWeapon W; local class<TDAmmoType> Ammo;
	foreach AllActors(class'TDXMenu', M) break;
	PC = WorldInfo.Game.Login("", "?Name=Tester?Team=0", Id, E); TDGame(WorldInfo.Game).SetTeam(PC, TDGame(WorldInfo.Game).Teams[0], false);
	foreach AllActors(class'TDPlayerStart', P) break;
	U = new(new(class'Engine'.static.GetEngine()) class'TDGameViewportClient') class'TDXMenuUI'; U.Menu = M; U.PC = PC; U.View = GameViewportClient(U.Outer); U.See = ""; U.Shots = ""; U.Steps = ""; U.Calls = ""; U.HearShots = 500; U.HearSteps = 250;
	U.Reach(); Is("old settings taken over", All(), "-1,500,250,-1"); Is("old ones empty", U.HearShots $ U.HearSteps, "00");
	U.bOpen = true; U.Go('Main'); RowOf("hear"); K('Enter'); Is("page", string(U.Page), "Hear"); Is("first line", U.Lines[U.Row].Id, "maps");
	U.Build(); Is("first field", U.Lines[U.Row].Id, "see"); Is("cursor", Value("see"), "_"); Is("other field", Value("shots"), "500 units");
	K('One'); K('Two'); K('NumPadThree'); K('Seven'); Is("typed 1237", All(), "1237,500,250,-1"); Is("shown", Value("see"), "1237_");
	K('BackSpace'); Is("backspace", All(), "123,500,250,-1"); K('A'); K('Period'); K('Subtract'); K('Left'); K('Right'); Is("no letters or arrows", All(), "123,500,250,-1");
	K('Enter'); Is("Enter goes on", U.Lines[U.Row].Id, "shots"); K('Four'); K('Five'); Is("first digit starts anew", All(), "123,45,250,-1");
	K('Down'); K('Zero'); Is("zero", All(), "123,45,0,-1"); K('Eight'); Is("no leading zero", All(), "123,45,8,-1");
	K('Down'); for (i = 0; i < 12; i++) K('Nine'); Is("at most 9 digits", All(), "123,45,8,999999999"); K('Delete'); Is("Delete empties", All(), "123,45,8,-1"); K('Up'); K('BackSpace'); K('BackSpace'); Is("empty: no limit", All(), "123,45,-1,-1");
	RowOf("reset"); K('Enter'); Is("reset", All(), "-1,-1,-1,-1"); K('Escape'); Is("back", string(U.Page), "Main"); Is("main line", Value("hear"), "as the map says (default)");
	M.MapSee = 700; M.MapCalls = 0; U.Reach(); Is("the map's own numbers", All(), "700,-1,-1,0"); U.SetField("see", "5"); Is("F2 overrules them", All(), "5,-1,-1,0"); U.SetField("see", ""); Is("empty: the map again", All(), "700,-1,-1,0"); M.MapSee = -1; M.MapCalls = -1; U.Reach();
	Is("immortal", Value("immortal"), "Off"); RowOf("immortal");
	// a shooter and a player
	B = Spawn(class'TDPawn_Medium',,, P.Location, P.Rotation,, true); PC.Possess(B, false); A = Spawn(class'TDXBrain'); TDGame(WorldInfo.Game).SetTeam(A, TDGame(WorldInfo.Game).Teams[1], false);
	F = Spawn(class'TDEnemyPawn_Light',,, P.Location + vect(0,300,0),,, true); A.Possess(F, false); F.ApplyLoadout("wAK47_FMJ|aAK47_None_None|w1911_FMJ|wGrenade|wGrenade");
	foreach F.InvManager.InventoryActors(class'TDWeapon', W) break; Ammo = class'TDAmmo_40sw_FMJ'; 
	K('Enter'); Is("immortal", Value("immortal"), "On"); Is("in the match", string(M.bImmortal), "True"); M.Senses(); Is("player", string(PC.bGodMode), "True");
	H.BoneName = 'Head';
	for (i = 0; i < 300; i++) { B.TakeDownBulletDamage(F, W, Ammo, B.Location, vect(0,0,0), H, class'DmgType_Fell'); if (i % 10 == 0) M.Senses(); }
	B.TakeDownExplosionDamage(F, 1, B.Location, B.Location, class'DmgType_Fell', true); B.Velocity = vect(0,0,-5000); B.TakeFallingDamage(); M.Senses();
	Is("alive after 300 shots, a grenade and a fall", string(B.IsAliveAndWell()), "True"); Is("no wounds", string(B.IsWounded()), "False");
	K('Enter'); M.Senses(); Is("off again", PC.bGodMode @ M.bImmortal @ (B.MaxFallSpeed == B.default.MaxFallSpeed), "False False True");
	for (i = 1; i < 300 && Died == 0; i++) { B.TakeDownBulletDamage(F, W, Ammo, B.Location, vect(0,0,0), H, class'DmgType_Fell'); if (!B.IsAliveAndWell()) Died = i; }
	Is("has a kill chance", string(Ammo.static.GetKillChance(1) > 0), "True");
	Is("dies without it", string(Died > 0), "True"); LogInternal("TDXT after shots:" @ Died);
	LogInternal("TDXT wrong:" @ Bad); ConsoleCommand("exit");
}
