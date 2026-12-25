// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Components/ActorComponent.h"

class USceneComponent : public UActorComponent
{
	MOCK_CLASS(USceneComponent, UActorComponent)
	void SetupAttachment(USceneComponent* InParent) { check(InParent && InParent != this && !bRegistered); Parent = InParent; }
	void SetMobility(EComponentMobility::Type NewMobility) { Mobility = NewMobility; }
	void SetUsingAbsoluteLocation(const bool bAbsolute) { bAbsoluteLocation = bAbsolute; }
	void SetUsingAbsoluteRotation(const bool bAbsolute) { bAbsoluteRotation = bAbsolute; }
	void SetVisibility(bool bNewVisibility, bool bPropagateToChildren) { bVisible = bNewVisibility; bPropagated = bPropagateToChildren; }
	void SetRelativeScale3D(FVector NewScale3D) { check(!NewScale3D.ContainsNaN()); Scale = NewScale3D; }

	void SetRelativeLocationAndRotation(FVector NewLocation, const FQuat& NewRotation, bool bSweep, FHitResult* OutSweepHitResult, ETeleportType Teleport)
	{
		(void)bSweep; (void)OutSweepHitResult; (void)Teleport;
		check(!NewLocation.ContainsNaN() && NewRotation.IsNormalized());   // the engine complains of both, and draws nothing sensible
		Location = NewLocation;
		Rotation = NewRotation;
		++Moves;
	}
	void SetWorldLocationAndRotation(FVector NewLocation, const FQuat& NewRotation, bool bSweep, FHitResult* OutSweepHitResult, ETeleportType Teleport)
	{
		const FTransform On = Parent ? Parent->GetComponentTransform() : FTransform();
		const FQuat Back = On.Rotation.Inverse();
		const FVector Local = Back.RotateVector(NewLocation - On.Translation);
		SetRelativeLocationAndRotation(bAbsoluteLocation ? NewLocation : FVector(Local.X / On.Scale3D.X, Local.Y / On.Scale3D.Y, Local.Z / On.Scale3D.Z), bAbsoluteRotation ? NewRotation : Back * NewRotation, bSweep, OutSweepHitResult, Teleport);
	}
	FTransform GetComponentTransform() const
	{
		FTransform T(Rotation, Location, Scale);
		if (!Parent) return T;
		const FTransform On = Parent->GetComponentTransform();
		if (!bAbsoluteLocation) T.Translation = On.TransformPosition(Location);
		if (!bAbsoluteRotation) T.Rotation = On.Rotation * Rotation;
		T.Scale3D = On.Scale3D * Scale;
		return T;
	}
	// drawn: it and, where that was passed down, those it hangs from
	bool IsVisible() const
	{
		if (!bVisible) return false;
		for (const USceneComponent* P = Parent; P; P = P->Parent) if (!P->bVisible && P->bPropagated) return false;
		return true;
	}

	USceneComponent* Parent = nullptr;
	EComponentMobility::Type Mobility = EComponentMobility::Movable;
	FVector Location, Scale{1, 1, 1};
	FQuat Rotation;
	bool bAbsoluteLocation = false, bAbsoluteRotation = false, bVisible = true, bPropagated = false;
	int Moves = 0;
};
