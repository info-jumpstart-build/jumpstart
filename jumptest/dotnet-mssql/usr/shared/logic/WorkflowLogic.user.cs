
using System;


namespace jumptest
{
   
    public interface IWorkflowUserLogic : IWorkflowLogic
    {
        // User-defined methods
    }

    public class WorkflowUserLogic : WorkflowLogic, IWorkflowUserLogic
    {
        public WorkflowUserLogic()
        {
           
        }
        
    }
}

