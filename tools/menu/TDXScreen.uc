/** Only a subclass may touch the engine's list of things on the screen. Nothing ever creates one of these. */
class TDXScreen extends GameViewportClient;

static function TDXMenuUI Find(GameViewportClient V)
{
	local int i;

	for (i = 0; i < V.GlobalInteractions.Length; i++) if (TDXMenuUI(V.GlobalInteractions[i]) != none) return TDXMenuUI(V.GlobalInteractions[i]);
	return none;
}

defaultproperties
{
}
