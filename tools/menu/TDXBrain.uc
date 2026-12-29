/**
 * An ordinary enemy of the game with two differences: noises farther away than the limits of the F2 menu don't reach it. In the game itself
 * distance hardly counts: any noise louder than 0.45, which includes a normal footstep, reaches every enemy on the map (measured 2026-12-28).
 * It also only notices what it can really see (TDXMenu.Notices). TDXMenu makes these instead of the game's own enemies. TDXSniper and TDXPirate are the same for two kinds that only some of the game's missions use.
 */
class TDXBrain extends TakedownAI_Cover;

var TDXMenu Menu;

// The rectangle it never leaves, drawn in the map maker. It has no height, so stairs inside it are fine.
var bool bStays;
var float MidX, MidY, HalfX, HalfY;
var float TurnedAt;                     // when it last had to turn back

const EDGE = 30;                        // so far in front of the edge it stops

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

/** From now on: not beyond this rectangle */
function Stay(float X, float Y, float W, float D)
{
	local CoverLink C;

	bStays = true; MidX = X; MidY = Y; HalfX = FMax(W - EDGE, 10); HalfY = FMax(D - EDGE, 10);
	AllowedCoverLinks.Length = 0;                                // the game looks for cover only among these, if there are any
	foreach WorldInfo.AllNavigationPoints(class'CoverLink', C) if (Within(C.Location)) AllowedCoverLinks.AddItem(C);
	LogInternal("TDXMenu:" @ Name @ "stays within" @ int(X - W) $ "," $ int(Y - D) @ "to" @ int(X + W) $ "," $ int(Y + D) @ "with" @ AllowedCoverLinks.Length @ "places for cover");
}

function bool Within(vector P)
{
	return !bStays || (Abs(P.X - MidX) <= HalfX && Abs(P.Y - MidY) <= HalfY);
}

/** The game asks this before it goes after somebody or looks where a noise came from. If not, it stays, aims and shoots. */
function bool AllowedToMoveToPoint(vector P)
{
	return Within(P) && Super.AllowedToMoveToPoint(P);
}

function bool EvaluateCover(ECoverSearchType Type, Actor GoalActor, out CoverInfo out_Cover, optional CoverInfo InBestCover, optional int InBestCoverRatingTheshold,
	optional NavMeshGoal_AtCover GoalEvaluator, optional float MaxDistFromGoal, optional vector OverrideGoalLoc)
{
	if (bStays && AllowedCoverLinks.Length == 0) return false;
	return Super.EvaluateCover(Type, GoalActor, out_Cover, InBestCover, InBestCoverRatingTheshold, GoalEvaluator, MaxDistFromGoal, OverrideGoalLoc)
		&& (out_Cover.Link == none || Within(out_Cover.Link.GetSlotLocation(out_Cover.SlotIdx)));
}

/** All walking begins here or in SetMoveGoal */
function SetMovePoint(vector P, optional Actor NewMoveFocus, optional bool bInterruptable, optional float OffsetDist, optional bool bIsValidCache, optional bool bAllowedToFire = true,
	optional bool bAllowPartialPath, optional bool bInCanPathfind = true, optional int inFocalPointYawOffset = 0)
{
	if (Within(P)) Super.SetMovePoint(P, NewMoveFocus, bInterruptable, OffsetDist, bIsValidCache, bAllowedToFire, bAllowPartialPath, bInCanPathfind, inFocalPointYawOffset);
	else bReachedMoveGoal = false;
}

event SetMoveGoal(Actor A, optional Actor NewMoveFocus, optional bool bInterruptable, optional float OffsetDist, optional bool bIsValidCache, optional bool bInCanPathfind = true,
	optional bool bForce, optional bool bAllowedToFire = true, optional bool bAllowPartialPath)
{
	if (A == none || Within(A.GetDestination(self))) Super.SetMoveGoal(A, NewMoveFocus, bInterruptable, OffsetDist, bIsValidCache, bInCanPathfind, bForce, bAllowedToFire, bAllowPartialPath);
	else bReachedMoveGoal = false;
}

/** Whatever it is up to, a way round through the outside or stepping aside: at the edge it goes no further. */
function Tick(float DeltaTime)
{
	local vector V, A;
	local float DX, DY;

	Super.Tick(DeltaTime);
	if (!bStays || Pawn == none || Pawn.Physics != PHYS_Walking) return;
	DX = Pawn.Location.X - MidX; DY = Pawn.Location.Y - MidY; V = Pawn.Velocity; A = Pawn.Acceleration;
	if (Abs(DX) > HalfX) { if (V.X * DX > 0) V.X = 0; if (A.X * DX > 0) A.X = 0; }
	if (Abs(DY) > HalfY) { if (V.Y * DY > 0) V.Y = 0; if (A.Y * DY > 0) A.Y = 0; }
	if (V == Pawn.Velocity && A == Pawn.Acceleration) return;
	Pawn.Velocity = V; Pawn.Acceleration = A;
	if (WorldInfo.TimeSeconds - TurnedAt < 1) return;            // gives up this walk; the game then thinks of something else
	TurnedAt = WorldInfo.TimeSeconds;
	AbortMovementCommands();
}

defaultproperties
{
}
