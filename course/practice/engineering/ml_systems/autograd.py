"""Scalar reverse-mode autodiff; no dependencies, Python 3.9+.

backward() computes a fresh gradient for every reachable node. Unlike PyTorch's
leaf accumulation, a repeated call returns the same gradients. Each training
step builds a new graph before changing parameter.data.
"""
import math


class Value:
    def __init__(self, data, parents=(), operation=""):
        self.data = float(data)
        self.grad = 0.0
        self.parents = tuple(parents)
        self.operation = operation
        self._backward = lambda: None

    @staticmethod
    def lift(value):
        return value if isinstance(value, Value) else Value(value)

    def __add__(self, other):
        other = self.lift(other)
        out = Value(self.data + other.data, (self, other), "+")
        def backward():
            self.grad += out.grad
            other.grad += out.grad
        out._backward = backward
        return out

    __radd__ = __add__

    def __mul__(self, other):
        other = self.lift(other)
        # Save forward values, as an autodiff tape would.
        left, right = self.data, other.data
        out = Value(left * right, (self, other), "*")
        def backward():
            self.grad += right * out.grad
            other.grad += left * out.grad
        out._backward = backward
        return out

    __rmul__ = __mul__

    def __pow__(self, exponent):
        if not isinstance(exponent, (float, int)):
            raise TypeError("This lab supports constant real exponents.")
        original = self.data
        out = Value(original ** exponent, (self,), "pow")
        def backward():
            if exponent != 0:
                self.grad += exponent * original ** (exponent - 1) * out.grad
        out._backward = backward
        return out

    def __neg__(self):
        return self * -1

    def __sub__(self, other):
        return self + -self.lift(other)

    def __rsub__(self, other):
        return self.lift(other) - self

    def __truediv__(self, other):
        return self * self.lift(other) ** -1

    def __rtruediv__(self, other):
        return self.lift(other) / self

    def exp(self):
        out = Value(math.exp(self.data), (self,), "exp")
        def backward():
            self.grad += out.data * out.grad
        out._backward = backward
        return out

    def log(self):
        original = self.data
        out = Value(math.log(original), (self,), "log")
        def backward():
            self.grad += out.grad / original
        out._backward = backward
        return out

    def tanh(self):
        out = Value(math.tanh(self.data), (self,), "tanh")
        def backward():
            self.grad += (1 - out.data ** 2) * out.grad
        out._backward = backward
        return out

    def relu(self):
        original = self.data
        out = Value(max(0.0, original), (self,), "relu")
        def backward():
            self.grad += (original > 0) * out.grad
        out._backward = backward
        return out

    def softplus(self):
        x = self.data
        out = Value(max(x, 0) + math.log1p(math.exp(-abs(x))), (self,), "softplus")
        sigmoid = 1 / (1 + math.exp(-x)) if x >= 0 else math.exp(x) / (1 + math.exp(x))
        def backward():
            self.grad += sigmoid * out.grad
        out._backward = backward
        return out

    def backward(self):
        # Iterative postorder works for graphs deeper than Python's recursion limit.
        topo, seen = [], set()
        stack = [(self, False)]
        while stack:
            node, expanded = stack.pop()
            if expanded:
                topo.append(node)
            elif node not in seen:
                seen.add(node)
                stack.append((node, True))
                stack.extend((parent, False) for parent in reversed(node.parents))
        for node in topo:
            node.grad = 0.0
        self.grad = 1.0
        for node in reversed(topo):
            node._backward()
        return topo

    def __repr__(self):
        return "Value(data={:.6g}, grad={:.6g})".format(self.data, self.grad)


def binary_cross_entropy(logit, label):
    return logit.softplus() - float(label) * logit


def gradcheck(function, values, epsilon=1e-5, atol=1e-6, rtol=1e-4):
    """Central difference on independent input coordinates; returns inspectable rows."""
    inputs = [Value(x) for x in values]
    function(*inputs).backward()
    rows = []
    for i, leaf in enumerate(inputs):
        plus, minus = list(values), list(values)
        plus[i] += epsilon
        minus[i] -= epsilon
        numerical = (function(*map(Value, plus)).data -
                     function(*map(Value, minus)).data) / (2 * epsilon)
        error = abs(leaf.grad - numerical)
        rows.append({"coordinate": i, "autograd": leaf.grad,
                     "finite_difference": numerical, "absolute_error": error,
                     "passed": error <= atol + rtol * abs(numerical)})
    return rows


if __name__ == "__main__":
    import json
    x = Value(3)
    y = x * x + x
    y.backward()
    print("y=x*x+x at x=3: y={}, dy/dx={}".format(y.data, x.grad))
    rows = gradcheck(lambda x, y: (x * y + x).tanh() + (y ** 2 + 1).log(), [0.4, -0.7])
    print(json.dumps(rows, indent=2))
