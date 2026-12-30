/** The menu on the screen: draws it and reads keys and mouse. Made once, it stays until the game is closed. */
class TDXMenuUI extends Interaction
	config(TDX);

// Remembered on this PC (Documents\My Games\UnrealEngine3\TakedownGame\Config\TakedownTDX.ini)
var config string LastPick;
var config array<string> Hosts;         // addresses of friends, the last one first
var config string See, Shots, Steps, Calls;      // what enemies notice, in units; empty: as the map says
var config int HearShots, HearSteps;    // the same from the first version, 0: no limit
var bool bImmortal;                     // for trying things out: not remembered, off when the game starts

var TDXMenu Menu;                       // of the map we are in
var PlayerController PC;
var GameViewportClient View;

struct Line
{
	var string Id, Label, Value, Hint;
	var bool bChange;                      // Left and Right change it
	var float Y;
};
var array<Line> Lines;
var int Row, Top;
var name Page;                          // Main, Maps, Join, Hear

var bool bOpen, bPaused, bFriends, bStarted;
var int MapAt, Foes, Mins;
var string Mode, Typed;
var int Typing;                         // the line in which a number is being typed, or -1
var string Joining;                     // address we are connecting to
var float JoinSince;
var string Note;
var float Since, NoteSince, Wait;        // real time, it also runs while the game is paused
var int FitReport, FitPause, FitMain;    // how the game's own screens are sized now
var GFxMoviePlayer MainSeen;             // the game makes a new main menu when joining fails
var array<name> Held;                   // keys whose release belongs to the menu too
var float MX, MY, PX, PY, PW, PH, LH;     // mouse, panel, height of a line
var vector2D Seen;
var float Moved;                        // when the game last reported movement itself, see Axis

const SHOWN = 16;

/** A new map */
function Attach(TDXMenu M, PlayerController NewPC, GameViewportClient V)
{
	local string Failed, First;

	Menu = M; PC = NewPC; View = V; Since = M.WorldInfo.RealTimeSeconds; Note = ""; FitReport = 0; FitPause = 0; FitMain = 0;
	Reach();
	V.HandleInputKey = Key; V.HandleInputAxis = Axis;
	if (NewPC.WorldInfo.NetMode != NM_Client) Failed = Joining;
	Joining = "";
	if (!bStarted)                                                // the game has just been started
	{
		bStarted = true;
		First = class'TDXMenu'.static.Told("Start", "Map");              // "Play in the game" in the map maker: straight on into that map
		if (AtHome() && First != "" && M.Find(First) >= 0)
		{
			Start(class'TDXMenu'.static.Address(First $ ";" $ Left(P(M.List[M.Find(First)], 1), 1) $ ";0;0;0"));
			return;
		}
	}
	if (AtHome())
	{
		Open(true);
		if (Failed != "") { Go('Join'); Tell("Could not join " $ Failed $ ". Is your friend playing, and do you have the same maps?"); }
	}
}

/** The map is being left: let go of everything in it. */
function NotifyGameSessionEnded()
{
	Menu = none; PC = none; MainSeen = none; bOpen = false; bPaused = false; Held.Length = 0;
}

/** Maps that were not started from this menu have none yet. */
event Tick(float DeltaTime)
{
	local WorldInfo W;
	local PlayerController P;
	local TDXMenu M;

	if (Menu != none)
	{
		if (Joining != "" && Menu.WorldInfo.RealTimeSeconds - JoinSince > 35) NoAnswer();
		return;
	}
	Wait += DeltaTime;
	if (Wait < 1) return;
	Wait = 0;
	W = class'Engine'.static.GetCurrentWorldInfo();
	if (W == none || W.GetMapName() ~= "TD_Lobby") return;       // the game's own waiting room keeps its own menu
	P = W.GetALocalPlayerController();
	if (P == none) return;
	foreach W.AllActors(class'TDXMenu', M) return;
	P.Spawn(class'TDXHost');
}

function Tell(string S)
{
	Note = S; if (InStr(S, "#") >= 0) Note = Left(S, InStr(S, "#"));
	NoteSince = Menu.WorldInfo.RealTimeSeconds;
}

function NoAnswer()
{
	Tell("No answer from " $ Joining $ ". Is your friend playing, and do you have the same maps?"); Joining = "";
}

/** In the game's main menu */
function bool AtHome()
{
	return TDPlayerController(PC) != none && TDPlayerController(PC).InMainMenu();
}

/** Tells the match what enemies notice. Works at once, also in the middle of a round. */
function Reach()
{
	if (HearShots > 0 || HearSteps > 0)                           // settings of the first version
	{
		if (HearShots > 0) Shots = string(HearShots); if (HearSteps > 0) Steps = string(HearSteps);
		HearShots = 0; HearSteps = 0; SaveConfig();
	}
	Menu.SightReach = Limit(See, Menu.MapSee); Menu.ShotReach = Limit(Shots, Menu.MapShots); Menu.StepReach = Limit(Steps, Menu.MapSteps); Menu.CallReach = Limit(Calls, Menu.MapCalls);
	Menu.bImmortal = bImmortal && !class'TDXMenu'.static.IsVersus(P(Menu.Current, 1));
}

function int Limit(string S, int Map)
{
	return S == "" ? Map : int(S);
}

function string Field(string Id)
{
	switch (Id)
	{
		case "see": return See;
		case "shots": return Shots;
		case "steps": return Steps;
		case "calls": return Calls;
	}
	return "";
}

function SetField(string Id, string S)
{
	switch (Id)
	{
		case "see": See = S; break;
		case "shots": Shots = S; break;
		case "steps": Steps = S; break;
		case "calls": Calls = S; break;
		default: return;
	}
	Reach(); SaveConfig();
}

/** A field to type in, on the page 'Hear' */
function AddField(string Id, string Label, int Map)
{
	local string S, M;

	S = Field(Id); M = Map < 0 ? "no limit" : string(Map);
	if (Lines.Length == Row) S = S $ "_"; else if (S == "") S = Map < 0 ? M : M @ "units"; else S = S @ "units";
	Add(Id, Label, S, (AtHome() ? "default: " : "this map: ") $ (AtHome() ? "as the map says" : M));
}

function string P(string S, int N)
{
	return class'TDXMenu'.static.Part(S, N);
}

function Open(bool bNow)
{
	local string S;

	if (bOpen == bNow) return;
	bOpen = bNow;
	if (bNow)
	{
		S = Menu.Current; if (S == "") S = LastPick;
		MapAt = Max(0, Menu.Find(P(S, 0))); Mode = P(S, 1); Foes = int(P(S, 2)); Mins = int(P(S, 3)); bFriends = P(S, 4) == "1";
		Go('Main'); MX = 0; MY = 0;
	}
	if (!AtHome() && PC.WorldInfo.NetMode == NM_Standalone && bNow != bPaused && !(bNow && PC.IsPaused()))
	{
		PC.SetPause(bNow); bPaused = bNow;
	}
}

function Go(name NewPage)
{
	Page = NewPage; Row = 0; Top = 0; Typing = -1;
	if (Page == 'Maps') Row = MapAt;
	if (Page == 'Join' && Typed == "" && Hosts.Length > 0) Typed = Hosts[0];
}

/** The mode that will be played: the wanted one, or the map's first. */
function string RealMode()
{
	local string All;

	All = P(Menu.List[MapAt], 1);
	return (Mode != "" && InStr(All, Mode) >= 0) ? Mode : Left(All, 1);
}

function string Pick()
{
	return P(Menu.List[MapAt], 0) $ ";" $ RealMode() $ ";" $ Foes $ ";" $ Mins $ ";" $ ((bFriends || class'TDXMenu'.static.IsVersus(RealMode())) ? 1 : 0);
}

function Add(string Id, string Label, optional string Value, optional string Hint, optional bool bChange)
{
	local Line L;

	L.Id = Id; L.Label = Label; L.Value = Value; L.Hint = Hint; L.bChange = bChange;
	Lines.AddItem(L);
}

function Build()
{
	local int i;
	local string M, S;
	local bool bGuest, bPlaying;

	Lines.Length = 0; bGuest = Menu.bGuest; bPlaying = !AtHome();
	if (Page == 'Maps')
	{
		for (i = 0; i < Menu.Count; i++)
		{
			S = Left(P(Menu.List[i], 0), 1) == "*" ? "the game's own" : "your map"; if (P(Menu.List[i], 0) ~= P(Menu.Current, 0)) S = "playing now";
			Add("map" $ i, P(Menu.List[i], 2), , S);
		}
		return;
	}
	if (Page == 'Join')
	{
		Add("connect", "Join", Typed $ "_", "type your friend's address");
		for (i = 0; i < Hosts.Length; i++) Add("host" $ i, "Last time", Hosts[i]);
		Add("paste", "Paste the address", , "Ctrl+V");
		Add("back", "Back");
		return;
	}
	if (Page == 'Hear')
	{
		AddField("see", "They see", Menu.MapSee);
		AddField("shots", "They hear shots", Menu.MapShots);
		AddField("steps", "Footsteps", Menu.MapSteps);
		AddField("calls", "Call comrades", Menu.MapCalls);
		Add("", "");
		Add("reset", "Reset to default", , "all: as the map says");
		Add("back", "Back");
		return;
	}
	M = RealMode();
	Add("maps", "Map", P(Menu.List[MapAt], 2), "Enter: all maps", true);
	Add("mode", "Mode", class'TDXMenu'.static.ModeName(M), class'TDXMenu'.static.IsVersus(M) ? "needs 2 players" : (Len(P(Menu.List[MapAt], 1)) > 1 ? "" : "the only one here"), true);
	if (M != "D" && M != "L")
	{
		if (Menu.Entrances(Menu.List[MapAt], M)) Add("entrance", "Entrance", Entrance() == 0 ? "A" : "B", bPlaying ? "only yours, from the next start" : (M == "A" ? "only yours, when attacking" : "only yours"), true);
		else Add("entrance", "Entrance", "picked by the game", "the only one here");
	}
	if (M == "T" || M == "O" || M == "B") Add("foes", "Enemies", class'TDXMenu'.static.FoesName(Foes), , true);
	if (!class'TDXMenu'.static.IsVersus(M)) Add("mins", "Time limit", Mins > 0 ? Mins @ "minutes" : "as the map says", , true);
	if (!bGuest && !class'TDXMenu'.static.IsVersus(M))
{
		Add("hear", "Enemies notice", (See $ Shots $ Steps $ Calls) == "" ? "as the map says (default)" : "as you set it", "Enter: see, hear, call");
		Add("immortal", "Immortality", bImmortal ? "On" : "Off", "until you quit the game", true);
	}
	if (!bGuest) Add("friends", "Friends can join", (bFriends || class'TDXMenu'.static.IsVersus(M)) ? "Yes" : "No", , true);
	Add("", "");
	Add("now", bPlaying ? "Play it now" : "Play", , bGuest ? "for everybody" : "");
	if (bPlaying && Menu.Current != "") Add("next", "Play it after this round");
	if (Menu.Next != "") Add("stop", "Stay on this map", , "cancels: " $ Menu.Title(P(Menu.Next, 0)));
	if (bPlaying) Add("home", "Back to the main menu", , bGuest ? "leaves your friends" : (PC.WorldInfo.NetMode == NM_ListenServer ? "ends the game for everybody" : ""));
	Add("", "");
	if (!bPlaying) Add("join", "Join a friend");
	Add("close", bPlaying ? "Close this menu" : "The game's own menu", , bPlaying ? "F2" : "weapons, settings. F2: back here");
	Add("quit", "Quit the game");
}

function Start(string Url)
{
	local TDPlayerController T;

	T = TDPlayerController(PC);
	Open(false);
	if (T != none && T.MyMainMenu != none) { T.MyMainMenu.Close(true); T.MyMainMenu = none; }
	PC.ConsoleCommand("open" @ Url);
}

function Remember()
{
	LastPick = Pick(); SaveConfig();
}

function Connect()
{
	local string S;

	S = Typed;
	if (S == "") return;
	Hosts.RemoveItem(S); Hosts.InsertItem(0, S); if (Hosts.Length > 4) Hosts.Length = 4;
	SaveConfig();
	Joining = S; JoinSince = Menu.WorldInfo.RealTimeSeconds; Note = "";
	PC.ConsoleCommand("open" @ S);
}

function Act(string Id)
{
	LogInternal("TDXMenu: chosen:" @ Id);
	if (Left(Id, 3) == "map" && Id != "maps") { MapAt = int(Mid(Id, 3)); Go('Main'); return; }
	if (Left(Id, 4) == "host") { Typed = Hosts[int(Mid(Id, 4))]; Connect(); return; }
	switch (Id)
	{
		case "maps": Go('Maps'); break;
		case "mode": case "entrance": case "foes": case "mins": case "friends": case "immortal": Change(Id, 1); break;
		case "see": case "shots": case "steps": case "calls": Move(1); break;
		case "hear": Go('Hear'); break;
		case "reset": See = ""; Shots = ""; Steps = ""; Calls = ""; Reach(); SaveConfig(); Tell("Enemies notice as much as the map says again"); break;
		case "now":
			Remember();
			if (Menu.bGuest || (PC.WorldInfo.NetMode == NM_ListenServer && P(Pick(), 4) == "1")) Send("now" @ Pick());      // everybody comes along
			else Start(class'TDXMenu'.static.Address(Pick()));
			break;
		case "next": Remember(); Send("next" @ Pick()); break;
		case "stop": Send("stop"); break;
		case "join": Go('Join'); break;
		case "connect": Connect(); break;
		case "paste": Typed = Clean(PC.PasteFromClipboard()); Row = 0; break;
		case "back": Go('Main'); break;
		case "close": Open(false); break;
		case "home": Open(false); TDPlayerController(PC).QuitGame(); break;
		case "quit": PC.ConsoleCommand("quit"); break;
	}
}

function Send(string S)
{
	Open(false);
	PC.ServerMutate("tdx" @ S);
}

function Change(string Id, int By)
{
	local string All;

	switch (Id)
	{
		case "maps": MapAt = (MapAt + By + Menu.Count) % Menu.Count; break;
		case "mode": All = P(Menu.List[MapAt], 1); Mode = Mid(All, (InStr(All, RealMode()) + By + Len(All)) % Len(All), 1); break;
		case "foes": Foes = (Foes + By + 3) % 3; break;
		case "entrance": if (Menu.Entrances(Menu.List[MapAt], RealMode())) SetEntrance(1 - Entrance()); break;
		case "mins": Mins = NextTime(By); break;
		case "friends": bFriends = !bFriends; break;
		case "immortal": bImmortal = !bImmortal; Reach(); break;
	}
}

/** The entrance this player starts from, 0 for A and 1 for B. The game keeps it with the player's other settings, and each player's own game tells the host. */
function int Entrance()
{
	local TDPlayerController D;

	D = TDPlayerController(PC);
	return (D != none && D.GetCurrentInsertionPoint() == 1) ? 1 : 0;
}

function SetEntrance(int N)
{
	local TDPlayerController D;

	D = TDPlayerController(PC);
	if (D == none) return;
	D.SaveInsertionPoint(N); D.SaveSettings();
	LogInternal("TDXMenu: entrance" @ Entrance());
}

function int NextTime(int By)
{
	local array<int> T;

	T.AddItem(0); T.AddItem(10); T.AddItem(20); T.AddItem(30); T.AddItem(45); T.AddItem(60); T.AddItem(90);
	return T[(Max(0, T.Find(Mins)) + By + T.Length) % T.Length];
}

/** Only what can be in an address, without "open" in front */
function string Clean(string S)
{
	local string Out, L;
	local int i;

	if (Left(Locs(S), 5) == "open ") S = Mid(S, 5);
	for (i = 0; i < Len(S) && Len(Out) < 60; i++)
	{
		L = Mid(S, i, 1);
		if (InStr("0123456789.:-abcdefghijklmnopqrstuvwxyz", Locs(L)) >= 0) Out = Out $ L;
	}
	return Out;
}

function string Letter(name K)
{
	local string S;

	S = Locs(string(K));
	if (Len(S) == 1) return S;
	if (Left(S, 6) == "numpad") S = Mid(S, 6);
	switch (S)
	{
		case "zero": return "0"; case "one": return "1"; case "two": return "2"; case "three": return "3"; case "four": return "4";
		case "five": return "5"; case "six": return "6"; case "seven": return "7"; case "eight": return "8"; case "nine": return "9";
		case "period": case "decimal": return "."; case "underscore": case "subtract": return "-";
	}
	return "";
}

function Move(int By)
{
	local int i;

	Typing = -1;
	for (i = 0; i < Lines.Length; i++)
	{
		Row = (Row + By + Lines.Length) % Lines.Length;
		if (Lines[Row].Id != "") return;
	}
}

function bool Key(int ControllerId, name K, EInputEvent Event, float Amount, optional bool bGamepad)
{
	local string L;
	local int At;

	if (Menu == none || PC == none) return false;
	if (Event == IE_Released)
	{
		if (Held.Find(K) < 0) return false;
		Held.RemoveItem(K);
		return true;
	}
	if (K == 'F2')
	{
		if (Event == IE_Pressed) { Open(!bOpen); Held.AddItem(K); }
		return true;
	}
	if (!bOpen || View.ViewportConsole.IsInState('Open') || View.ViewportConsole.IsInState('Typing') || Left(string(K), 1) == "F" && Len(string(K)) > 1 && K != 'Five' && K != 'Four') return false;
	if (Event == IE_Pressed && Held.Find(K) < 0) Held.AddItem(K);
	if (Event != IE_Pressed && Event != IE_Repeat) return true;
	At = Pointed();                                               // before Build, which forgets where the lines are
	Build();
	Row = Clamp(Row, 0, Lines.Length - 1);
	if (Page == 'Join')
	{
		if (K == 'BackSpace') { Typed = Left(Typed, Len(Typed) - 1); Row = 0; return true; }
		if (K == 'V' && (Held.Find('LeftControl') >= 0 || Held.Find('RightControl') >= 0)) { Act("paste"); return true; }
		L = Letter(K);
		if (L != "") { if (Len(Typed) < 60) Typed = Typed $ L; Row = 0; return true; }
	}
	if (Page == 'Hear' && InStr("|see|shots|steps|calls|", "|" $ Lines[Row].Id $ "|") >= 0)      // a whole number, digit by digit. The first digit starts a new one, no digit left: no limit
	{
		L = Field(Lines[Row].Id);
		if (K == 'BackSpace') { SetField(Lines[Row].Id, Left(L, Len(L) - 1)); Typing = Row; return true; }
		if (K == 'Delete') { SetField(Lines[Row].Id, ""); Typing = Row; return true; }
		if (Letter(K) != "" && InStr("0123456789", Letter(K)) >= 0)
		{
			if (Typing != Row || L == "0") L = "";
			if (Len(L) < 9) SetField(Lines[Row].Id, L $ Letter(K));
			Typing = Row; return true;
		}
	}
	switch (K)
	{
		case 'Up': case 'W': case 'MouseScrollUp': Move(-1); break;
		case 'Down': case 'S': case 'MouseScrollDown': Move(1); break;
		case 'Left': case 'A': if (Lines[Row].bChange) Change(Lines[Row].Id, -1); break;
		case 'Right': case 'D': if (Lines[Row].bChange) Change(Lines[Row].Id, 1); break;
		case 'Enter': case 'SpaceBar': if (Event == IE_Pressed) Act(Lines[Row].Id); break;
		case 'LeftMouseButton': case 'RightMouseButton':
			if (Event != IE_Pressed || At < 0 || At >= Lines.Length) break;
			Row = At;
			if (Lines[Row].bChange && K == 'RightMouseButton') Change(Lines[Row].Id, -1); else Act(Lines[Row].Id);
			break;
		case 'Escape': if (Page == 'Main') Open(false); else Go('Main'); break;
	}
	return true;
}

/** The line under the mouse, or -1 */
function int Pointed()
{
	local int i;

	if (MX < PX || MX > PX + PW) return -1;
	for (i = 0; i < Lines.Length; i++) if (Lines[i].Id != "" && Lines[i].Y > 0 && MY >= Lines[i].Y && MY < Lines[i].Y + LH) return i;
	return -1;
}

function bool Axis(int ControllerId, name K, float Delta, float DeltaTime, bool bGamepad)
{
	if (Menu == none || !bOpen) return false;
	Moved = Menu.WorldInfo.RealTimeSeconds;
	if (K == 'MouseX') MX += Delta; else if (K == 'MouseY') MY -= Delta; else return true;
	if (Pointed() >= 0 && Pointed() != Row) { Row = Pointed(); Typing = -1; }
	return true;
}

function Write(Canvas C, string S, float X, float Y, float Size, byte R, byte G, byte B)
{
	C.SetDrawColor(0, 0, 0, 220); C.SetPos(X + 1, Y + 1); C.DrawText(S, false, Size, Size);
	C.SetDrawColor(R, G, B); C.SetPos(X, Y); C.DrawText(S, false, Size, Size);
}

/** The game's own screens lie on top of everything: they step aside for the menu, and leave a strip for our line of text. */
function int Fit(GFxMoviePlayer M, bool bShown, int Was, bool bStrip, Canvas C)
{
	local int Want;

	if (M == none || !bShown) return 0;
	Want = 3; if (bStrip) Want = 2; if (bOpen) Want = 1;
	if (Want == Was) return Was;
	if (Want == 1) M.SetViewport(0, 0, 1, 1);
	else if (Want == 2) M.SetViewport(0, 0, C.SizeX, C.SizeY * 0.95);
	else if (Was != 0) M.SetViewport(0, 0, C.SizeX, C.SizeY);
	return Want;
}

/** The game makes the report after the round itself. Ours takes its place, or it would say "Disarm all bombs" on every map. */
function OwnReport(TDPlayerController D)
{
	local array<string> Texts;
	local array<int> Done;
	local TDUI_AfterActionReport Old;

	Old = D.AAR_Movie;
	if (Old == none || !Old.bMovieIsOpen || TDXPause(Old) != none || !Menu.Tasks(Texts, Done)) return;
	D.AAR_Movie = new class'TDXPause';
	D.AAR_Movie.SetTimingMode(TM_Real);
	D.AAR_Movie.Init(LocalPlayer(D.Player));
	D.AAR_Movie.Start(false);
	Old.Close(true);
	D.ClientShowAfterActionReport();                              // fills it in
	FitReport = 0;
}

function Draw(Canvas C)
{
	local float S, X, Y, Now;
	local int i, N;
	local string T;
	local TDPlayerController D;
	local vector2D Mouse;

	if (Menu == none || PC == none) return;
	D = TDPlayerController(PC);
	C.Font = class'Engine'.static.GetMediumFont();
	S = FMax(C.ClipY / 1080.0, 0.6); LH = 42 * S; Now = Menu.WorldInfo.RealTimeSeconds;
	if (D != none)
	{
		OwnReport(D);
		FitReport = Fit(D.AAR_Movie, D.AAR_Movie != none && D.AAR_Movie.bMovieIsOpen, FitReport, true, C);
		if (D.MyMainMenu != MainSeen)
		{
			MainSeen = D.MyMainMenu; FitMain = 0;
			if (Joining != "" && AtHome() && Now - JoinSince > 1) { NoAnswer(); if (TDGameViewportClient(View) != none) TDGameViewportClient(View).ClearErrorMessage(); }
		}
		FitMain = Fit(D.MyMainMenu, D.MyMainMenu != none && D.MyMainMenu.bMovieIsOpen, FitMain, true, C);
	}
	if (TDHUD(PC.myHUD) != none) FitPause = Fit(TDHUD(PC.myHUD).PauseMovie, TDHUD(PC.myHUD).PauseMovie != none && TDHUD(PC.myHUD).PauseMovie.bMovieIsOpen, FitPause, false, C);
	if (!bOpen)
	{
		if (FitReport == 2 || FitMain == 2) Write(C, (Note != "" && FitReport == 2) ? Note : "F2: maps, modes, friends", 40 * S, C.ClipY * 0.958, S * 1.6, 255, 210, 90);
		else if (Note != "" && Now - NoteSince < 8) Write(C, Note, 40 * S, C.ClipY * 0.27, S * 1.6, 255, 210, 90);
		else if (Now - Since < 15) Write(C, "F2: maps, modes, friends", 40 * S, C.ClipY * 0.27, S * 1.6, 220, 220, 220);
		return;
	}

	Build();
	Row = Clamp(Row, 0, Lines.Length - 1); if (Lines[Row].Id == "") Move(1);
	N = Min(Lines.Length, SHOWN); Top = Clamp(Top, Max(0, Row - SHOWN + 1), Row); Top = Min(Top, Lines.Length - N);
	PW = 1160 * S; PH = (N + 5.8) * LH; PX = (C.ClipX - PW) / 2; PY = (C.ClipY - PH) / 2;
	if (AtHome()) { C.SetDrawColor(0, 0, 0); C.SetPos(0, 0); C.DrawRect(C.ClipX, C.ClipY); }
	C.SetDrawColor(22, 28, 34, 240); C.SetPos(PX, PY); C.DrawRect(PW, PH);
	C.SetDrawColor(200, 40, 35); C.SetPos(PX, PY); C.DrawRect(PW, 5 * S);
	X = PX + 34 * S; Y = PY + LH * 0.7;
	T = "Takedown: play"; if (Page == 'Maps') T = "Choose a map  (" $ (Row + 1) $ " of " $ Lines.Length $ ")"; if (Page == 'Join') T = "Join a friend"; if (Page == 'Hear') T = "What enemies notice";
	Write(C, T, X, Y, S * 2.1, 255, 255, 255); Y += LH * 1.6;
	for (i = 0; i < Lines.Length; i++)
	{
		if (i < Top || i >= Top + N) { Lines[i].Y = 0; continue; }
		Lines[i].Y = Y;
		if (i == Row) { C.SetDrawColor(200, 40, 35, 200); C.SetPos(X - 14 * S, Y - 3 * S); C.DrawRect(PW - 40 * S, LH); }
		Write(C, Lines[i].Label, X, Y, S * 1.6, 255, 255, 255);
		T = Lines[i].Value; if (Lines[i].bChange) T = "<  " $ T $ "  >";
		Write(C, T, X + 270 * S, Y, S * 1.6, 255, 210, 90);
		Write(C, Lines[i].Hint, X + 710 * S, Y, S * 1.6, 160, 170, 175);
		Y += LH;
	}
	Y += LH * 0.5; T = "";
	if (Joining != "") T = "Connecting to " $ Joining $ " ...";
	else if (Note != "" && Now - NoteSince < 30) T = Note;
	if (T != "") Write(C, T, X, Y, S * 1.5, 255, 210, 90);
	else if (Page == 'Hear')
	{
		Write(C, "Type any number of units. Empty (Backspace): as the map says. 0: not at all. It counts at once.", X, Y, S * 1.5, 190, 200, 205);
		Write(C, "A person is about 180 units tall. Call: how near comrades must be to hear about you.", X, Y + LH * 0.85, S * 1.5, 190, 200, 205);
	}
	else if (Page == 'Main' && !Menu.bGuest && P(Pick(), 4) == "1")
	{
		T = class'TDXMenu'.static.Told("Host", "Address"); if (T == "") T = "in Radmin VPN, it starts with 26.";
		Write(C, "Your address for friends:" @ T, X, Y, S * 1.5, 190, 200, 205);
		Write(C, "They need your maps: the file TDX_Maps.zip in the folder 'share'", X, Y + LH * 0.85, S * 1.5, 190, 200, 205);
	}
	Write(C, "Up/Down: choose     Left/Right: change     Enter: OK     Esc: back", X, PY + PH - LH * 0.95, S * 1.3, 130, 140, 145);

	Mouse = View.GetMousePosition();                              // in the main menu, until the first click: from then on the game holds the pointer and reports movement to Axis
	if (Mouse.X != Seen.X || Mouse.Y != Seen.Y)
	{
		if (AtHome() && Now - Moved > 0.3) { MX = Mouse.X; MY = Mouse.Y; if (Pointed() >= 0) Row = Pointed(); }
		Seen = Mouse;
	}
	if (MX == 0 && MY == 0) return;                               // not used yet
	MX = FClamp(MX, 1, C.ClipX - 2); MY = FClamp(MY, 1, C.ClipY - 2);
	C.SetDrawColor(0, 0, 0); C.SetPos(MX - 1, MY - 1); C.DrawRect(12 * S, 12 * S);
	C.SetDrawColor(255, 255, 255); C.SetPos(MX, MY); C.DrawRect(10 * S, 10 * S);
}

defaultproperties
{
	Page=Main
	Typing=-1
}
