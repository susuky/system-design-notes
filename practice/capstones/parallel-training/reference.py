"""Learner-owned tensor operations used by the real process runner."""
import math
import torch
import torch.distributed as dist


class CopyToTensorParallel(torch.autograd.Function):
    @staticmethod
    def forward(ctx,x):return x
    @staticmethod
    def backward(ctx,gradient):
        gradient=gradient.contiguous().clone();dist.all_reduce(gradient)
        return gradient


class SumFromTensorParallel(torch.autograd.Function):
    @staticmethod
    def forward(ctx,x):
        output=x.clone();dist.all_reduce(output)
        return output
    @staticmethod
    def backward(ctx,gradient):return gradient


def column_linear(x,weight):
    return CopyToTensorParallel.apply(x) @ weight


def row_linear(x,weight):
    return SumFromTensorParallel.apply(x @ weight)


def pipeline_loss(output,target,total_elements):
    return (output-target).square().sum()/total_elements


def token_weight(local_count,total_count,world_size):
    return local_count*world_size/total_count


def route_tokens(logits,capacity):
    """Stable top-1 routing; overflow bypasses the expert branch."""
    experts=logits.argmax(-1).tolist();counts=[0]*logits.shape[1];accepted=[]
    for expert in experts:
        accepted.append(counts[expert]<capacity)
        counts[expert]+=1
    return experts,accepted


def expert_forward(inputs,weight):
    return inputs @ weight


def expert_backward(inputs,weight,output_gradient):
    return output_gradient @ weight.T, inputs.T @ output_gradient


def topology_cost(parameters,activation_elements,dp,tp,pp,bytes_per_element=4,bandwidth_gbps=25,latency_us=10,microbatches=8,tp_backward_elements=None):
    """One DP reduction, one TP forward+backward pair, and PP boundary exchange.

    activation_elements is the TP forward output size. Supply the TP backward
    input size separately when shapes differ; default assumes equal sizes.
    """
    shard_bytes=parameters*bytes_per_element/(tp*pp)
    dp_bytes=2*(dp-1)/dp*shard_bytes
    backward_elements=activation_elements if tp_backward_elements is None else tp_backward_elements
    tp_forward_bytes=2*(tp-1)/tp*activation_elements*bytes_per_element
    tp_backward_bytes=2*(tp-1)/tp*backward_elements*bytes_per_element
    tp_bytes=tp_forward_bytes+tp_backward_bytes
    pp_bytes=2*(pp-1)*activation_elements*bytes_per_element
    steps=2*(dp-1)+4*(tp-1)+2*(pp-1)
    return {'weight_bytes_per_rank':shard_bytes,'dp_ring_bytes_per_rank':dp_bytes,
            'tp_ring_bytes_per_rank':tp_bytes,'tp_forward_bytes_per_rank':tp_forward_bytes,
            'tp_backward_bytes_per_rank':tp_backward_bytes,'tp_collectives':2 if tp>1 else 0,'collective_latency_steps':steps,'pipeline_link_bytes':pp_bytes,
            'communication_ms':(dp_bytes+tp_bytes+pp_bytes)/(bandwidth_gbps*1e9/8)*1000+steps*latency_us/1000,
            'pipeline_utilization':microbatches/(microbatches+pp-1)}
