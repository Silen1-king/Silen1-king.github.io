---
title: "人工智能导论实验"
date: 2026-12-28 02:06:06
updated: 2026-12-28 02:12:41
description: 人工智能导论课的三个实践任务：用 K-Means 给 FashionMNIST 聚类（目标函数、分配与更新、只保证局部最优），用 CNN 给 FashionMNIST 分类（神经网络基础、卷积、ReLU、池化、Softmax 和提高准确率的思路），时序神经网络 RNN/GRU 部分未完待续。
categories: [学校课程]
tags: [人工智能导论, 机器学习, 深度学习]
math: true
---

其实主要是三个实践任务：机器学习聚类模型实践、卷积神经网络分类模型实践、时序神经网络分类模型实践。会以算法的介绍加上具体实践代码来呈现这几个实践任务。

## 1. 机器学习聚类模型实践

**数据集**：FashionMNIST <https://github.com/zalandoresearch/fashion-mnist>

**聚类算法**：K-Means

### K-Means算法介绍

**算法的实质**：K-Means 的实质是一个优化问题：用 k 个代表点概括全部数据，让每个点到它的代表点的距离平方之和最小。

整个算法的实现主要是两步：中心固定时，把每个点分给最近的中心；分组固定时，把中心放到组内均值。这两步轮流做，直到分组不再变化。

**局限性**：问题要的是全局最优，但是算法的每一步都是在当前条件下的最优解，所以目标值只降不升，算法一定会停。但停在哪里取决于初始中心，**它只保证局部最优，不保证全局最优。**所以这个算法是一个快速的贪心近似。(贪心的含义：初始中心放得不好，就会停在一个 J 偏大的稳定状态)

### 举例分析

给定 n 个点 x₁, …, xₙ 和簇数 k，K-Means 要找一个划分 C₁, …, Cₖ 和对应的中心 μ₁, …, μₖ，使下面的量最小：

$$
J(C,\mu) = \sum_{j=1}^{k} \sum_{x_i \in C_j} \lVert x_i - \mu_j \rVert^2
$$

这个量叫簇内平方和（within-cluster sum of squares，WCSS），也叫 SSE 或失真度（distortion）；scikit-learn 里叫 inertia。

中心取均值不是人为规定，而是推出来的。分组固定时，对 μⱼ 求导并令导数为 0，得到的最优中心正是簇内点的平均值：

$$
\mu_j = \frac{1}{|C_j|} \sum_{x_i \in C_j} x_i
$$

均值之所以最优，是因为目标用的是平方欧氏距离；如果换成绝对值距离，最优中心会变成中位数，算法也就变成 k-medians。

### 算法流程：分配和更新轮流做

1. 初始化：选出 k 个初始中心。最朴素的做法是从数据里随机挑 k 个点，更推荐 k-means++（见后文）。
2. 分配：每个点归入离它最近的中心所在的簇。
3. 更新：每个中心移到本簇所有点的均值。
4. 判断：这一轮没有点换簇，或中心移动量小于阈值，就停止；否则回到第 2 步

### 具体实例代码

```python
import gzip
from pathlib import Path
from urllib.request import urlretrieve

import matplotlib.pyplot as plt
import numpy as np

URL = "https://raw.githubusercontent.com/zalandoresearch/fashion-mnist/master/data/fashion/train-images-idx3-ubyte.gz"
FILE = Path("train-images-idx3-ubyte.gz")


# ---------- 算法 ----------

#给图像分组
def assign(images, centers):
    """分配：每张图归入最近的中心。"""
    distances = [((images - c) ** 2).sum(axis=1) for c in centers]
    return np.argmin(distances, axis=0)    #返回每张图对应的中心索引

#根据分组重新计算中心
def update(images, labels, k):
    """更新：每个中心移到簇内均值。"""
    centers = []
    for j in range(k):
        members = images[labels == j]      # 取出分到第 j 簇的所有图
        new_center = members.mean(axis=0)  # 同一个像素位置，在这些图之间取平均
        centers.append(new_center)
    return np.array(centers)               #返回新的中心数组

#让这两步交替进行
def kmeans(images, k):
    centers = images[:k]                 # 初始化：前 k 张图作中心
    labels = assign(images, centers)

    while True:
        centers = update(images, labels, k)
        new_labels = assign(images, centers)
        if np.array_equal(new_labels, labels):   # 没有图换簇，收敛
            return centers, labels
        labels = new_labels


# ---------- 数据 ----------

if not FILE.exists():
    urlretrieve(URL, FILE)
pixels = np.frombuffer(gzip.decompress(FILE.read_bytes()), np.uint8, offset=16)
images = pixels.reshape(-1, 784) / 255               # 每行一张图，像素缩放到 0～1
images = np.random.default_rng(42).permutation(images)[:3000]


# ---------- 运行 ----------

centers, labels = kmeans(images, k=10)

center_images = centers.reshape(10, 28, 28)
strip = np.hstack(center_images)               
plt.imshow(strip, cmap="gray")
plt.axis("off")
plt.savefig("centers.png")
print("图片已保存到：", Path("centers.png").resolve())
plt.show()
```

## 2. 卷积神经网络分类模型实践

**数据集**：FashionMNIST <https://github.com/zalandoresearch/fashion-mnist>

卷积神经网络（Convolutional Neural Network，简称 CNN），属于有监督学习里的分类算法

CNN 严格来说是一种网络结构，不是专门的分类算法。CNN擅长看图：它用很多小"模板"在图片上滑动，找出边缘、纹理、形状等特征，再根据这些特征判断图里是什么

我们先把它和k-means做一个对比

| | k-means | CNN 分类 |
| --- | --- | --- |
| 类型 | 无监督，数据没有标签 | 有监督，每张图都有标签（"猫""狗"） |
| 目标 | 把相似的数据分成 K 堆 | 学会预测新图片的标签 |
| 学到什么 | K 个中心点 | 卷积核等权重里的数字 |
| 怎么学 | 反复"分配 → 更新中心" | 反复"预测 → 算误差 → 调权重" |

两者都是先随机初始化，再一轮轮改进，**区别在于 CNN 有标准答案可以对照。**

### 前置知识：神经网络

正式开始学习CNN之前，我们需要多做一些前期的知识储备

#### 什么是神经网路

神经网络的核心思想是从海量数据中自动总结规律：给它足够多的输入和对应的正确答案，它通过不断微调内部成千上万个数值参数，最终拟合出一个从输入到输出的复杂函数。

一个标准的神经网络由许多神经元/节点和连线组成，按信息流动的方向分为三部分：

- **输入层（Input Layer）**：负责接收原始数据。例如识别一张图片时，每个节点可以对应图片中一个像素的亮度值。
- **隐藏层（Hidden Layers）**：神经网络真正进行“思考”和特征提取的地方。隐藏层越多，网络通常就越“深”——这就是深度学习（Deep Learning）中“深度”二字的由来。
- **输出层（Output Layer）**：给出最终的预测结果（比如判断图片是“猫”还是“狗”的概率）。

#### 那么在单个神经元里发生了什么

本质上只做两步非常简单的数学运算：

1. **加权求和**：先进行加权求和，每一条连线都有一个权重（Weight, $w$），神经元把所有上游传来的信号 $x_i$ 乘以对应的权重，再加上一个基础偏移量偏置（Bias, $b$）：

   $$
   z = \sum w_i x_i + b
   $$

2. **激活函数**：把算出来的 $z$ 丢进一个非线性函数（如 ReLU、Sigmoid）中处理，决定这个神经元要不要“激活”以及输出多强的信号。

   激活函数非常关键——如果没有它，无论叠加多少层，整个网络在数学上都等价于一个普通的线性方程，无法解决复杂的现实问题。

#### 神经网络怎么学习

当然，神经网络刚建好时，里面的权重都是随机初始化的，此时的输出完全是胡言乱语。

它需要进行学习，类似我们做题，对答案，得到新知的过程。

分为3步：

1. 前向传播（Forward Propagation）：数据从输入层流向输出层，网络算出一个预测结果。
2. 计算损失（Loss Function）：用数学公式衡量“预测结果”和“真实答案”之间差了多远，这个差距叫损失（Loss）。
3. 反向传播与梯度下降（Backpropagation & Gradient Descent）：这是神经网络最核心的算法。利用微积分中的链式法则，把误差从输出层一层层倒推回去，算出每个权重对误差“负多大责任”（即梯度），然后沿着让误差减小的方向微调这些权重。

然后这次实验我们需要掌握的就是CNN（卷积神经网络）以及RNN/GRU（时序神经网络）

#### 为什么需要“卷积”

在电脑眼里，灰度图就是一个数字表格，每个数代表一个像素的亮度

普通神经网络会让每个神经元连接所有像素。一张 200×200 的图有 40,000 个像素，接 1,000 个神经元就要 4,000 万个权重。这样计算量大，并且其参数与输入的绝对空间位置强绑定，导致同一局部特征在发生空间平移时无法复用已学表征，必须在新的位置上重新学习---缺乏权重共享机制。

而卷积其实就是**带权重共享的局部特征提取器**，每次只看一小块，并用同一个模板扫完整张图。

卷积层要求输入里必须写明每张图有几个通道，通道就是每个像素用几个数来描述：灰度图：1 个数（亮度），所以是 1 个通道；彩色图：3 个数（红、绿、蓝），所以是 3 个通道

### CNN的核心四大步骤

#### 1. 卷积：找特征

小模板叫卷积核。把它盖在图上，对应位置相乘再相加，得到一个数，然后滑到下一格重复。

例子：

```text
图片（左黑右白）        卷积核（找竖直边缘）    结果（特征图）
0 0 0 1 1 1
0 0 0 1 1 1            -1 0 1               0 3 3 0
0 0 0 1 1 1            -1 0 1               0 3 3 0
0 0 0 1 1 1            -1 0 1               0 3 3 0
0 0 0 1 1 1                                 0 3 3 0
0 0 0 1 1 1
```

最左上角的 3×3 全是 0：结果为 0，这里没有边缘。

向右滑一格：每行是 0 0 1，算出 0×(-1) + 0×0 + 1×1 = 1，三行相加得 3，说明这里有边缘。

**所以结果中的数字越大，表示这个位置越符合模板。**

把卷积核类比成 k-means 的中心点，两者都像"模板"，只是 k-means 算距离，卷积算的是相乘再相加。

会同时用很多个卷积核，各找各的特征。这些数字不用人设计，是训练时自己学出来的。

#### 2. 激活函数 ReLU：保留正响应

规则很简单：**负数变 0，正数不变。**

两个矩阵相乘，结果还是一个矩阵。无论叠 10 层还是 100 层，从数学上看都能合并成一次线性变换。线性变换在空间里只能画出直线或平面，不引入非线性，网络永远只能用一条直线去切分数据，学不到复杂规律。

ReLU 把负数一刀切变成 0，相当于告诉下一层：“没匹配上的地方直接安静，只把有用的特征（正响应）往后传。”这不仅去除了噪声，还让网络变得稀疏（大量神经元输出为 0），计算更快、更不容易过拟合。

**用“折角”拼出任意曲线**： 单个 ReLU 只是把一条直线折了一下，看起来很粗糙。但当把成百上千个 ReLU 经过不同权重组合、叠加在一起时，就能像用无数段小折线逼近圆弧一样，拟合出任意复杂的非线性曲线。

#### 3. 池化：缩小图片

最常见的是最大池化：每个 2×2 的小块只留最大值。

```text
1 3 | 2 0
5 2 | 1 4         5 4
---------    →    7 6
0 7 | 3 3
1 2 | 6 1
```

**这样计算量更小，而且特征稍微移动一点，结果也不会大变。**

#### 4. 全连接层 + Softmax：做判断

最后把所有特征汇总，给每个类别打分，再用 Softmax 转成加起来等于 1 的概率

例：猫 0.85、狗 0.12、鸟 0.03，于是预测为"猫"

**完整流程**：图片 → [卷积 → ReLU → 池化] → [卷积 → ReLU → 池化] → 全连接 → 各类概率

### 具体实例代码

```python
import torch
from torch import nn
from torchvision.datasets import FashionMNIST

torch.manual_seed(42)


# ---------- 模型 ----------

model = nn.Sequential(
    # 输入：1×28×28
    nn.Conv2d(1, 16, kernel_size=3, padding=1),    # 卷积：提取 16 种局部特征 → 16×28×28
    nn.ReLU(),                                     # 激活：引入非线性
    nn.MaxPool2d(2),                               # 池化：长宽减半 → 16×14×14

    nn.Conv2d(16, 32, kernel_size=3, padding=1),   # 再卷积：组合成更复杂的特征 → 32×14×14
    nn.ReLU(),
    nn.MaxPool2d(2),                               # → 32×7×7

    nn.Flatten(),                                  # 拉平 → 1568
    nn.Linear(32 * 7 * 7, 10),                     # 全连接：输出 10 个类别的得分
)


# ---------- 训练与测试 ----------

def train(model, images, labels, epochs=5, batch_size=64):
    loss_fn = nn.CrossEntropyLoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=0.001)    #Adam：用什么方法改，最基础的方法叫梯度下降：新权重 = 旧权重 − 学习率 × 梯度

    for epoch in range(epochs):
        for batch in torch.randperm(len(images)).split(batch_size):   # 打乱，每次取 64 张
            scores = model(images[batch])            # 1. 前向传播：算出得分
            loss = loss_fn(scores, labels[batch])    # 2. 计算损失：预测与答案差多少
            optimizer.zero_grad()                    #    清空上一批的梯度
            loss.backward()                          # 3. 反向传播：算出梯度
            optimizer.step()                         # 4. 更新参数：让损失变小
        print(f"第 {epoch + 1} 轮完成")


@torch.no_grad()    # 测试时不需要梯度
def test(model, images, labels):
    predictions = model(images).argmax(dim=1)        # 得分最高的类别就是预测结果
    return (predictions == labels).float().mean().item()


# ---------- 数据 ----------

def load(is_train):
    data = FashionMNIST("data", train=is_train, download=True)
    images = data.data.unsqueeze(1) / 255            # 形状 (张数, 1, 28, 28)，像素缩放到 0～1
    return images, data.targets


# ---------- 运行 ----------

images, labels = load(True)
train(model, images, labels)                         
images, labels = load(is_train=False)      
accuracy = test(model, images, labels)           
print(f"测试准确率：{accuracy:.2%}")
```

### 提高准确率的思路

#### 多训练几轮

```python
train(model, *load(is_train=True), epochs=10)
```

最简单，可以先试。但轮数太多会开始过拟合，测试准确率不再上升。

#### 加强模型

```python
model = nn.Sequential(
    nn.Conv2d(1, 32, kernel_size=3, padding=1),    # 16 → 32 个卷积核
    nn.BatchNorm2d(32),                            # 新增
    nn.ReLU(),
    nn.MaxPool2d(2),

    nn.Conv2d(32, 64, kernel_size=3, padding=1),   # 32 → 64 个卷积核
    nn.BatchNorm2d(64),                            # 新增
    nn.ReLU(),
    nn.MaxPool2d(2),

    nn.Flatten(),
    nn.Dropout(0.3),                               # 新增
    nn.Linear(64 * 7 * 7, 10),
)
```

- **更多卷积核**：能找的特征种类更多。
- **BatchNorm**：把每层输出的数值调整到合适的范围，训练更稳、更快。
- **Dropout**：训练时随机把 30% 的特征变成 0，逼模型不要只依赖少数几个特征，减轻过拟合。

用了后两个，就必须在 `train` 函数开头加 `model.train()`，在 `test` 函数开头加 `model.eval()`，因为它们在训练和测试时的做法不同。

#### 数据增强

训练时随机把一半图片左右翻转，相当于让模型见到更多样的图：

```python
x = images[batch]
flip = torch.rand(len(x)) < 0.5     # 随机选出约一半
x[flip] = x[flip].flip(-1)          # 左右翻转
scores = model(x)                   # 代替原来的 model(images[batch])
```

衣服翻过来还是衣服，所以可以这么做；如果是识别数字就不行，翻转后的数字就不对了。

## 3. 时序神经网络分类模型实践

其实课程实践的要求就是RNN/GRU，但我觉得也许研究学习一下LSTM会有更大的收获

（未完待续）
