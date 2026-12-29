/** See TDXBrain */
class TDXSniper extends TakedownAI_Cover_Sniper;

var TDXMenu Menu;

function HandleHearNoise(float Loudness, Actor NoiseMaker, optional Name NoiseName)
{
	if (NoiseMaker == none || class'TDXBrain'.static.Hears(self, Menu, NoiseMaker, NoiseMaker.Location)) Super.HandleHearNoise(Loudness, NoiseMaker, NoiseName);
}

event HearNoiseNoActor(NoiseInfo Noise, optional Name NoiseName)
{
	if (class'TDXBrain'.static.Hears(self, Menu, none, Noise.NoiseLocation)) Super.HearNoiseNoActor(Noise, NoiseName);
}

event NotifyEnemyBecameVisible(Pawn Seen, float Since)
{
	if (class'TDXBrain'.static.Notices(self, Menu, Seen)) Super.NotifyEnemyBecameVisible(Seen, Since);
}

event Possess(Pawn P, bool bVehicle)
{
	if (Menu == none) foreach WorldInfo.AllActors(class'TDXMenu', Menu) break;
	Super.Possess(P, bVehicle);
}

function bool SelectEnemy()
{
	if (Menu == none || Menu.MayAim(self)) return Super.SelectEnemy();
	SetEnemy(none);
	return false;
}

defaultproperties
{
}
