// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Engine/World.h"

template <class T>
class TActorIterator
{
public:
	explicit TActorIterator(const UWorld* InWorld) : World(InWorld) { Settle(); }
	void operator++() { ++At; Settle(); }
	explicit operator bool() const { return At < World->Actors.size(); }
	T* operator*() const { return static_cast<T*>(World->Actors[At]); }
	T* operator->() const { return **this; }

private:
	void Settle() { while (At < World->Actors.size() && !World->Actors[At]->IsA(T::StaticClass())) ++At; }
	const UWorld* World;
	size_t At = 0;
};
