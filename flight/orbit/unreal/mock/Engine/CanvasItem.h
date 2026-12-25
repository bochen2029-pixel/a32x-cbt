// A stand-in of this project's own: see mock/README.md. MIT.
#pragma once

#include "Fonts/SlateFontInfo.h"

class FCanvasItem
{
public:
	virtual ~FCanvasItem() = default;
	virtual void MockDraw(class UCanvas* Canvas) = 0;
};
class FCanvasTextItem : public FCanvasItem
{
public:
	FCanvasTextItem(const FVector2D& InPosition, const FText& InText, const FSlateFontInfo& InFontInfo, const FLinearColor& InColor) : Position(InPosition), Text(InText), Font(InFontInfo), Colour(InColor) {}
	void EnableShadow(const FLinearColor& InColor, const FVector2D& InOffset) { (void)InColor; (void)InOffset; }
	virtual void MockDraw(UCanvas* Canvas) override;

	FVector2D Position;
	FText Text;
	FSlateFontInfo Font;
	FLinearColor Colour;
};
