// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "GenericPlatform/GenericPlatformAffinity.h"

#include <thread>

class FRunnable;

class FRunnableThread
{
public:
	static FRunnableThread* Create(FRunnable* InRunnable, const TCHAR* ThreadName, uint32 InStackSize, EThreadPriority InThreadPri, uint64 InThreadAffinityMask, EThreadCreateFlags InCreateFlags);
	bool Kill(bool bShouldWait);
	~FRunnableThread();
	static bool bMockNone;   // for a machine that has no threads to give

private:
	FRunnable* Runnable = nullptr;
	std::thread Thread;
};
