/** See TDXBrain */
class TDXPirate extends TakedownAI_Cover_Pirate;

var TDXMenu Menu;

function HandleHearNoise(float Loudness, Actor NoiseMaker, optional Name NoiseName)
{
	if (NoiseMaker == none || class'TDXBrain'.static.Hears(self, Menu, NoiseMaker, NoiseMaker.Location)) Super.HandleHearNoise(Loudness, NoiseMaker, NoiseName);
}

event HearNoiseNoActor(NoiseInfo Noise, optional Name NoiseName)
{
	if (class'TDXBrain'.static.Hears(self, Menu, none, Noise.NoiseLocation)) Super.HearNoiseNoActor(Noise, NoiseName);
}

defaultproperties
{
}
