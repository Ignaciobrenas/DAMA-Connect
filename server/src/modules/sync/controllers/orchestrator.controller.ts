import { NextFunction, Request, Response } from 'express';
import { orchestratorService } from '../services/orchestrator.service';

function getTenantId(req: Request): string {
  return req.user?.tenantId || 'master';
}

export async function getOrchestratorSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.getSettings(getTenantId(req));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function updateOrchestratorSettings(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.updateSettings(getTenantId(req), req.body || {});
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function testOrchestratorInstance(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.testOrchestratorInstance(getTenantId(req), req.body);
    res.json({ success: data.success, data, message: data.message });
  } catch (error) {
    next(error);
  }
}

export async function discoverN8nWorkflows(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.discoverN8nWorkflows(getTenantId(req));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function listOrchestratorWorkflows(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.listWorkflows(getTenantId(req));
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getOrchestratorWorkflowById(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.getWorkflowById(getTenantId(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function createOrchestratorWorkflow(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.createWorkflow(getTenantId(req), req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function updateOrchestratorWorkflow(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.updateWorkflow(
      getTenantId(req),
      req.params.id,
      req.body
    );
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function deleteOrchestratorWorkflow(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.deleteWorkflow(getTenantId(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function testOrchestratorWorkflow(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await orchestratorService.testWorkflow(getTenantId(req), req.params.id);
    res.json({ success: data.success, data, message: data.message });
  } catch (error) {
    next(error);
  }
}
