# Marginalia v2 试用任务单

## 给测试者（Kim、Tom、Mike）

**大约 20 分钟。** 我在测试的是这个网站，不是你。卡住了、看不懂、觉得哪里别扭，都直接说出来，
这正是我想知道的。做的时候请边做边说你在想什么。

**开始前：** 用浏览器的**无痕 / 隐私窗口**打开 https://marginalia-fullstack-eight.vercel.app
，就当是第一次来。需要登录时，用你上次的账号。

1. **先别点任何东西。** 看一眼这个页面：你觉得它是做什么的？你会先点哪里？
2. **跟着页面上的提示做下去**，直到它说已经完成。过程中我不会提示你。
3. **整句解释。** 在第 4 到 20 章里，找一句你读不懂的长句，把整句选中，然后选 **AI explain**。
   读完之后说说：它把这句话讲清楚了吗？太长还是刚好？如果你读过这本书，它有没有提到这句之后才发生的事？
   找不到合适的句子，可以用下面这几句：
   - 第 4 章：*They were of a respectable family in the north of England; a circumstance more
     deeply impressed on their memories than that their brother’s fortune and their own had
     been acquired by trade.*
   - 第 16 章：*At first there seemed danger of Lydia’s engrossing him entirely, for she was a
     most determined talker; but being likewise extremely fond of lottery tickets, she soon grew
     too much interested in the game, too eager in making bets and exclaiming after prizes, to
     have attention for anyone in particular.*
   - 第 18 章：*“I can readily believe,” answered he, gravely, “that reports may vary greatly with
     respect to me; and I could wish, Miss Bennet, that you were not to sketch my character at
     the present moment, as there is reason to fear that the performance would reflect no credit
     on either.”*
4. **Wiki lookup，查两样东西。** 一样是那个年代的东西，你自己挑，比如一种马车、一种舞或者一种牌戏；
   另一样是书里的地名：第 6 章的 *Pemberley*。两次的结果有什么不同？你看得懂为什么不同吗？
5. **打开笔记本（Notebook）**，找到你刚才存下的东西。
6. **换一本更难的书。** 回到首页，在书架上点 **Add a book**。上传你手上的 Marcuse《单向度的人》
   （英文的 .epub 或 .txt，整本或几章都行；没有文件就复制几页粘贴进去），检查书名和作者，加到书架上。
   找一句最绕的长句，选中，用 AI explain。它讲清楚了吗？比在《傲慢与偏见》里更有用还是更没用？
   手上没有的话，就点书架上的 **Read the sample**（黑格尔）。

**最后三个问题：**

- 第一次打开时，你过了多久才知道该做什么？是页面上的什么告诉你的？
- 那三步引导，对你来说是有用、多余，还是碍事？
- 如果明天还会用它，你最想改的一件事是什么？

---

## 给你（主持和记录）

**开始前确认：**

- 线上已经是新版本：打开首页，应该看到 *Read Pride and Prejudice with a guide in the margin.* 和一个
  **Start Chapter 1** 按钮。如果看到的是第一章正文，说明 #13、#15 还没合并或还没部署完。
- 任务 4 需要 Wiki 防剧透（#6 的 PR）也已上线：在第 6 章选中 *Pemberley*，用 Wiki lookup，应该看到
  "Wikipedia’s article on “Pemberley” tells the story of the book"。如果看到的是条目摘要，就先跳过任务 4。
- 任务 6 需要书架也已上线：首页应该是一个书架，有《傲慢与偏见》、黑格尔样章和 **Add a book**。
- 每个人都用无痕窗口。普通窗口里，他们上次留下的记录会让首页变成 Welcome back，就看不到引导了。
- 至少一个人用手机，最好是平时就用手机读书的那位。手机上第 2 步（选中整句）最容易卡住。

**怎么主持：** 只念任务，不演示，不解释，也不帮忙。他们问"该怎么做"时，反问一句"你觉得呢？"。
卡住超过一分钟再给提示，并记下来，这也是结果。

**重点看什么（对应 v2 改了的地方）：**

| 改动 | 看什么 |
|---|---|
| 首页（助教的反馈） | 几秒钟内能不能说出这是做什么的？会不会直接点 Start Chapter 1？ |
| 三步引导 | 每一步是自己做出来的，还是要你提示？有没有人点 Skip？有没有人没注意到引导？ |
| 整句解释 | 选中整句顺不顺手（尤其是手机）；主干讲清楚了没有；有没有剧透。如果有，记下章节和句子，我会把它加进 eval |
| Wiki 防剧透 | 查 Pemberley 时，看懂为什么不显示吗？会不会以为网站坏了？ |
| 书架和自己的书 | 找得到 Add a book 吗？上传顺不顺，书名作者对不对？分部分阅读会不会迷路？Marcuse 的长句讲得清不清楚？有没有替作者"提前下结论"？ |

**记录（每人一张）：**

| 任务 | 做到了吗 | 卡在哪里，卡了多久 | 原话 |
|---|---|---|---|
| 1 首页 | | | |
| 2 引导 | | | |
| 3 整句 | | | |
| 4 Wiki | | | |
| 5 笔记本 | | | |
| 6 自己的书 | | | |
| 三个问题 | | | |

**结束后：** 把记录发给我，中文就行。我会翻译整理进 README 的 "Testing with readers (v2)"，
卡住的地方中午 feature freeze 之前修好。
