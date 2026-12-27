/** The game's pause menu (Esc) and its report after the round, but with the real objectives of our maps. The game itself only knows one text for every
 *  mission of this mode: "Disarm all bombs". TDXMenu and TDXMenuUI put this in the place of the original. */
class TDXPause extends TDUI_AfterActionReport;

function TDXMenu Map()
{
	local TDXMenu M;

	if (GetPC() != none) foreach GetPC().AllActors(class'TDXMenu', M) return M;
	return none;
}

/** Called by the game's own screen when it wants to show the list */
function AS_GetObjectiveText(string gameMode, string mapID)
{
	local TDXMenu M;
	local array<string> Texts;
	local array<int> Done;
	local GFxObject Root, L, O;
	local int i;

	M = Map();
	if (M == none || !M.Tasks(Texts, Done)) { Super.AS_GetObjectiveText(gameMode, mapID); return; }
	Root = GetVariableObject("_root"); L = CreateArray();
	if (Root == none || L == none) return;
	for (i = 0; i < Texts.Length; i++)
	{
		O = CreateObject("Object");
		O.SetString("objective", Texts[i]); O.SetBool("complete", Done[i] != 0);
		L.SetElementObject(i, O);
	}
	Root.SetObject("objectives", L);
}

function string AS_GetCurrentModeFrienlyName()
{
	local TDXMenu M;

	M = Map();
	return (M != none && M.Part(M.Current, 1) == "O") ? "Objectives" : Super.AS_GetCurrentModeFrienlyName();
}

function string AS_GetCurrentMapFriendlyName()
{
	local TDXMenu M;
	local string S;

	S = Super.AS_GetCurrentMapFriendlyName(); M = Map();
	return (S == "" && M != none) ? M.Title(M.MapName()) : S;
}

defaultproperties
{
}
