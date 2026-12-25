// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "UObject/Object.h"

class FCanvasItem;

class UCanvas : public UObject
{
	MOCK_CLASS(UCanvas, UObject)
	void DrawItem(FCanvasItem& Item);
	float ClipX = 1920, ClipY = 1080;
	int32 SizeX = 1920, SizeY = 1080;
	struct FSaid { std::wstring Text; double X, Y; float Points; };
	std::vector<FSaid> Said;   // what was written on it since it was last wiped
	int Lines = 0;
};
