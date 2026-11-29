// Greybox mechanic tests (content/greybox). Placeholder lines only; not part of the story.

VAR greybox_peeled = false

=== greybox_intro ===
@fade in time=0.6
-> END

=== greybox_sticker ===
{ greybox_peeled: -> done }
墙上贴着一枚银灰色的猫爪贴纸，一个角翘了起来。 #line:greybox_sticker_1
* [揭开]
    @peel wall
    // Ink runs an assignment together with the line before it unless a text line follows,
    // so keep a line after this one: the variable must not be set until the peel is finished.
    ~ greybox_peeled = true
    后面还有一层。 #line:greybox_sticker_3
* [不碰它]
- -> END
= done
墙面被掀开了，后面是另一层。 #line:greybox_sticker_2
-> END

=== greybox_nika ===
尼卡: 喵。（……你是怎么进来的？） #smug #line:greybox_nika_1
-> END
