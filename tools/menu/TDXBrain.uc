/**
 * An ordinary enemy of the game with two differences: noises farther away than the limits of the F2 menu don't reach it. In the game itself
 * distance hardly counts: any noise louder than 0.45, which includes a normal footstep, reaches every enemy on the map (measured 2026-12-28).
 * It also only notices what it can really see (TDXMenu.Notices). TDXMenu makes these instead of the game's own enemies. TDXSniper and TDXPirate are the same for two kinds that only some of the game's missions use.
 */
class TDXBrain extends TakedownAI_Cover;

var TDXMenu Menu;

/** Is this noise near enough? Me: the listener */
static function bool Hears(TakedownAI_Cover Me, out TDXMenu M, Actor Maker, vector Spot)
{
	local int Reach;

	if (M == none) foreach Me.WorldInfo.AllActors(class'TDXMenu', M) break;
	if (M == none || Me.Pawn == none) return true;
	if (TDPawn(Maker) != none) Reach = M.StepReach;             // steps, landing after a jump
	else
	{
		Reach = M.ShotReach;
		if (Weapon(Maker) != none && Maker.Owner != none) Spot = Maker.Owner.Location;                           // these two have no place of their own
		else if (TDWeaponAttachment(Maker) != none && TDWeaponAttachment(Maker).TDPawnOwner != none) Spot = TDWeaponAttachment(Maker).TDPawnOwner.Location;
		else if (TDProj_Grenade(Maker) != none && Reach >= 0) Reach = Max(Reach, 700);      // they still run from a grenade at their feet
	}
	if (Reach >= 0 && VSize(Spot - Me.Pawn.Location) > Reach) return false;
	if (TDPawn(Maker) != none && Pawn(Maker).GetTeamNum() != Me.GetTeamNum()) M.Reason(Me, "heard" @ Maker @ "at" @ int(VSize(Spot - Me.Pawn.Location)));
	return true;
}

static function bool Notices(TakedownAI_Cover Me, out TDXMenu M, Pawn Seen)
{
	if (M == none) foreach Me.WorldInfo.AllActors(class'TDXMenu', M) break;
	return M == none || Me.Pawn == none || M.Notices(Me, Seen);
}

function HandleHearNoise(float Loudness, Actor NoiseMaker, optional Name NoiseName)
{
	if (NoiseMaker == none || Hears(self, Menu, NoiseMaker, NoiseMaker.Location)) Super.HandleHearNoise(Loudness, NoiseMaker, NoiseName);
}

/** A bullet that hits something. The place counts, not who fired it. */
event HearNoiseNoActor(NoiseInfo Noise, optional Name NoiseName)
{
	if (Hears(self, Menu, none, Noise.NoiseLocation)) Super.HearNoiseNoActor(Noise, NoiseName);
}

/** The game says that somebody came into view. It is not always right, so the menu looks again and repeats this once it is true. */
event NotifyEnemyBecameVisible(Pawn Seen, float Since)
{
	if (Notices(self, Menu, Seen)) Super.NotifyEnemyBecameVisible(Seen, Since);
}

event Possess(Pawn P, bool bVehicle)
{
	if (Menu == none) foreach WorldInfo.AllActors(class'TDXMenu', Menu) break;
	Super.Possess(P, bVehicle);
}

/** Choosing somebody to fight, from the list of all whom the game believes to be in view */
function bool SelectEnemy()
{
	if (Menu == none || Menu.MayAim(self)) return Super.SelectEnemy();
	SetEnemy(none);
	return false;
}

defaultproperties
{
}
