// RtrEffects.cpp - see RtrEffects.h. NOT YET COMPILED WITH UNREAL (see RtrConvert.h). MIT.

#include "RtrEffects.h"

#include "Components/AudioComponent.h"
#include "GameFramework/Actor.h"
#include "NiagaraComponent.h"
#include "NiagaraSystem.h"
#include "Sound/SoundBase.h"

#include "Quiet.h"

void URtrEffects::Draw(const rtr::Picture& Picture)
{
	if (Names.Num() == 0)
	{
		for (int32 Index = 0; Index < rtr::EFFECTS; ++Index)
		{
			Names.Add(FName(UTF8_TO_TCHAR(rtr::effectNames()[Index])));
		}
	}
	// made when there is something for them to play, not before: a component with nothing in it would only be ticked
	if (PlumeSystem && !Plume)
	{
		Plume = NewObject<UNiagaraComponent>(GetOwner());
		Plume->SetupAttachment(this);
		Plume->SetAsset(PlumeSystem, true);
		Plume->RegisterComponent();
		Plume->Activate(true);
	}
	if (Voice && !Player)
	{
		Player = NewObject<UAudioComponent>(GetOwner());
		Player->SetupAttachment(this);
		Player->bAllowSpatialization = false;   // the mix has the ear's place in it already (Bridge/Effects.h, aboard)
		Player->SetSound(Voice);
		Player->RegisterComponent();
		Player->Play(0.0f);
	}
	for (int32 Index = 0; Index < rtr::EFFECTS; ++Index)
	{
		if (Plume)
		{
			Plume->SetVariableFloat(Names[Index], Picture.effects[Index]);
		}
		if (Player)
		{
			Player->SetFloatParameter(Names[Index], Picture.effects[Index]);
		}
	}
}
