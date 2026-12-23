
using System;


namespace jumptest
{
   
    public interface IOperationUserLogic : IOperationLogic
    {
        // User-defined methods
    }

    public class OperationUserLogic : OperationLogic, IOperationUserLogic
    {
        public OperationUserLogic()
        {
           
        }
        
    }
}

