
using System;


namespace jumptest
{
   
    public interface IWorkflowTypeUserLogic : IWorkflowTypeLogic
    {
        // User-defined methods
    }

    public class WorkflowTypeUserLogic : WorkflowTypeLogic, IWorkflowTypeUserLogic
    {
        public WorkflowTypeUserLogic()
        {
           
        }
        
    }
}

