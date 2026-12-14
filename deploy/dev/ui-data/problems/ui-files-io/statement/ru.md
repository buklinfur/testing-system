# Сумма квадратов

Даны $n$ целых чисел $a_1, a_2, \ldots, a_n$. Найдите

$$
S = \sum_{i=1}^{n} a_i^2 .
$$

Читайте из файла `input.txt`, пишите в файл `output.txt` — не в стандартный ввод и вывод.

![Схема: программа читает input.txt и пишет output.txt](images/schema.png)

## Входные данные

В первой строке $n$ ($1 \le n \le 10^5$), во второй — $n$ чисел, $|a_i| \le 10^4$.

## Выходные данные

Одно число $S$.

## Для любопытных

Сумму можно записать через скалярное произведение: $S = \vec a \cdot \vec a$, а для двух чисел —
матрицей:
$$
\begin{pmatrix} a_1 & a_2 \end{pmatrix}
\begin{pmatrix} a_1 \\ a_2 \end{pmatrix} = a_1^2 + a_2^2
$$

Формула с ошибкой должна показаться исходником: $\frac{1}{$.

| $n$ | Время Python | Время C++ |
|---:|---|---|
| $10^3$ | мгновенно | мгновенно |
| $10^5$ | ~0,1 с | ~0,01 с |

Чтение файла на трёх языках:

```python
with open("input.txt") as f:
    n = int(f.readline())
```

```c
FILE *f = fopen("input.txt", "r");
fscanf(f, "%d", &n);
```

```cpp
std::ifstream in("input.txt");
in >> n;
```

Подробнее о файлах — в памятке [[памятка:ui-files-io-howto]]; памятка, которой нет: [[памятка:ui-no-such-note]].
Внешняя ссылка: [документация Python](https://docs.python.org/3/tutorial/inputoutput.html).

Проверка безопасности (всё ниже должно остаться текстом или ничем не стать):
<script>alert("xss")</script> <b>сырой HTML</b>, [ссылка javascript](javascript:alert(1)),
внешняя картинка ![внешняя](https://example.org/x.png) и файл, который не картинка: ![не картинка](images/notpicture.png).
