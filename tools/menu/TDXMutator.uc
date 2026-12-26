/** Started with every map through "?Mutator=TDXMenu.TDXMutator". Makes sure the map has a menu, and hands it the players' choices. */
class TDXMutator extends Mutator;

var TDXMenu Menu;
var string Options;                     // how the map was started

function InitMutator(string S, out string ErrorMessage)
{
	local TDXMenu M;

	Options = S;
	Super.InitMutator(S, ErrorMessage);
	foreach AllActors(class'TDXMenu', M) return;                // it stands in the map and starts by itself
	Spawn(class'TDXHost');
}

/** Teams: the game's own waiting room chooses them, but nobody passes through it here. Against each other: the smaller team. Otherwise all on the players' side. */
function ModifyLogin(out string Portal, out string S)
{
	local GameReplicationInfo G;
	local int Team;

	Super.ModifyLogin(Portal, S);
	G = WorldInfo.GRI;
	if (TDRoundBasedMPGame(WorldInfo.Game) == none && TDSinglePlayerGame(WorldInfo.Game) == none) return;
	if (TDRoundBasedMPGame(WorldInfo.Game) != none && TDLastManStanding(WorldInfo.Game) == none && G != none && G.Teams.Length > 1
		&& G.Teams[0] != none && G.Teams[1] != none && G.Teams[1].Size < G.Teams[0].Size) Team = 1;
	S = "?Team=" $ Team $ S;                                    // the first one counts
}

function Mutate(string S, PlayerController From)
{
	if (Left(S, 4) == "tdx " && Menu != none) Menu.Choose(Mid(S, 4), From);
	else Super.Mutate(S, From);
}

defaultproperties
{
}
